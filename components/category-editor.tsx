"use client"

import * as React from "react"
import {
  Check,
  Copy,
  FilePlus,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react"

import {
  deleteItem,
  saveBreadcrumb,
  saveCategory,
  saveCollection,
  saveMainCategory,
  type ActionResult,
} from "@/app/(frontend)/actions"
import { useCopy } from "@/components/copy-button"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { breadcrumbRootId } from "@/lib/breadcrumbs"
import type {
  BreadcrumbSummary,
  CategorySummary,
  CollectionSummary,
  StoreSummary,
  SubcategorySummary,
} from "@/lib/categories"
import { cn } from "@/lib/utils"

/**
 * An item in the tree, by its Payload record. "breadcrumbs" is the store at the top of
 * the breadcrumbs view.
 */
export type Target = {
  type:
    "store" | "main" | "category" | "collection" | "breadcrumbs" | "breadcrumb"
  docId: number
}

/** The item with everything above it, from the complete (unfiltered) data. */
type Place =
  | { type: "store"; store: StoreSummary }
  | { type: "main"; store: StoreSummary; main: CategorySummary }
  | {
      type: "category"
      store: StoreSummary
      main: CategorySummary
      category: SubcategorySummary
    }
  | { type: "collection"; store: StoreSummary; collection: CollectionSummary }
  | { type: "breadcrumbs"; store: StoreSummary }
  | {
      type: "breadcrumb"
      store: StoreSummary
      breadcrumb: BreadcrumbSummary
      parent: BreadcrumbSummary | null
    }

type BreadcrumbPlace = Extract<
  Place,
  { type: "breadcrumbs" } | { type: "breadcrumb" }
>
type CatalogPlace = Exclude<Place, BreadcrumbPlace>

const isBreadcrumbPlace = (place: Place): place is BreadcrumbPlace =>
  place.type === "breadcrumbs" || place.type === "breadcrumb"

type Job = { action: "add" | "edit" | "delete"; place: Place }

function findPlace(stores: StoreSummary[], target: Target): Place | null {
  for (const store of stores) {
    if (target.type === "store") {
      if (store.docId === target.docId) return { type: "store", store }
      continue
    }
    if (target.type === "breadcrumbs") {
      if (store.docId === target.docId) return { type: "breadcrumbs", store }
      continue
    }
    if (target.type === "breadcrumb") {
      for (const top of store.breadcrumbs) {
        if (top.docId === target.docId)
          return { type: "breadcrumb", store, breadcrumb: top, parent: null }
        const child = top.children.find((b) => b.docId === target.docId)
        if (child)
          return { type: "breadcrumb", store, breadcrumb: child, parent: top }
      }
      continue
    }
    for (const main of store.categories) {
      if (target.type === "main") {
        if (main.docId === target.docId) return { type: "main", store, main }
        continue
      }
      for (const category of main.subcategories) {
        if (target.type === "category") {
          if (category.docId === target.docId)
            return { type: "category", store, main, category }
          continue
        }
        const collection = category.collections.find(
          (c) => c.docId === target.docId
        )
        if (collection) return { type: "collection", store, collection }
      }
    }
  }
  return null
}

const EditorContext = React.createContext<
  ((action: Job["action"], target: Target) => void) | null
>(null)

type ProviderProps = {
  /** All stores, not just the ones matching the current search. */
  stores: StoreSummary[]
  canEdit: boolean
  /** Called after adding something, with the tree ids that lead to it. */
  onAdded: (path: string[]) => void
  children: React.ReactNode
}

export function CategoryEditor({
  stores,
  canEdit,
  onAdded,
  children,
}: ProviderProps) {
  // The job stays in place while the dialog closes, so its text doesn't vanish early.
  const [job, setJob] = React.useState<(Job & { key: number }) | null>(null)
  const [open, setOpen] = React.useState(false)
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  const start = (action: Job["action"], target: Target) => {
    const place = findPlace(stores, target)
    if (!place) return
    setError(null)
    setJob((prev) => ({ action, place, key: (prev?.key ?? 0) + 1 }))
    setOpen(true)
  }

  const run = (save: () => Promise<ActionResult>) =>
    startTransition(async () => {
      setError(null)
      const result = await save().catch(() => ({
        ok: false as const,
        error: "Could not reach the server. Reload the page and try again.",
      }))
      startTransition(() => {
        if (!result.ok) return setError(result.error)
        setOpen(false)
        if (job?.action === "add") onAdded(pathTo(job.place))
      })
    })

  return (
    <EditorContext value={canEdit ? start : null}>
      {children}
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        {job && (
          <DialogContent key={job.key}>
            {job.action === "delete" ? (
              <DeleteForm
                place={job.place}
                pending={pending}
                error={error}
                run={run}
              />
            ) : isBreadcrumbPlace(job.place) ? (
              <BreadcrumbForm
                action={job.action}
                place={job.place}
                pending={pending}
                error={error}
                run={run}
              />
            ) : (
              <EditForm
                action={job.action}
                place={job.place}
                pending={pending}
                error={error}
                run={run}
              />
            )}
          </DialogContent>
        )}
      </Dialog>
    </EditorContext>
  )
}

function pathTo(place: Place) {
  switch (place.type) {
    case "store":
      return [place.store.code]
    case "main":
      return [place.store.code, place.main.id]
    case "category":
      return [place.store.code, place.main.id, place.category.id]
    case "collection":
      return []
    case "breadcrumbs":
      return [breadcrumbRootId(place.store)]
    case "breadcrumb":
      return [breadcrumbRootId(place.store), place.breadcrumb.id]
  }
}

type FormProps = {
  pending: boolean
  error: string | null
  run: (save: () => Promise<ActionResult>) => void
}

function Field({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  const id = React.useId()
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        maxLength={255}
        autoComplete="off"
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

function SelectField({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & React.ComponentProps<"select">) {
  const id = React.useId()
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="h-8 w-full min-w-0 rounded-lg border border-input bg-popover px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

function FormError({ error }: { error: string | null }) {
  return (
    <p role="alert" className={cn("text-destructive", !error && "hidden")}>
      {error}
    </p>
  )
}

function Cancel({ pending }: { pending: boolean }) {
  return (
    <DialogClose
      disabled={pending}
      render={<Button type="button" variant="outline" />}
    >
      Cancel
    </DialogClose>
  )
}

/** Every collection of a store once, grouped by main category. */
function collectionGroups(store: StoreSummary) {
  return store.categories.map((main) => ({
    id: main.id,
    name: main.name,
    // The "All …" entry repeats the others.
    collections: [
      ...new Map(
        main.subcategories.flatMap((s) => s.collections).map((c) => [c.id, c])
      ).values(),
    ].sort((a, b) => a.title.localeCompare(b.title)),
  }))
}

function BreadcrumbForm({
  action,
  place,
  pending,
  error,
  run,
}: FormProps & { action: Job["action"]; place: BreadcrumbPlace }) {
  const { store } = place
  const adding = action === "add"
  const current =
    !adding && place.type === "breadcrumb" ? place.breadcrumb : null
  const parent =
    place.type === "breadcrumb"
      ? adding
        ? place.breadcrumb
        : place.parent
      : null
  const hasChildren = Boolean(current?.children.length)

  // Each collection can be used once.
  const used = new Set(
    store.breadcrumbs
      .flatMap((b) => [b, ...b.children])
      .filter((b) => b.docId !== current?.docId)
      .map((b) => b.collection?.docId)
  )

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? "")
    const id = (name: string) => (value(name) ? Number(value(name)) : null)
    run(() =>
      saveBreadcrumb({
        id: current?.docId,
        storeId: store.docId,
        parentId: id("parent"),
        collectionId: id("collection"),
        collectionPagesOnly: form.has("collectionPagesOnly"),
        name: value("name"),
        nameEn: value("nameEn"),
      })
    )
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{adding ? "Add" : "Edit"} breadcrumb</DialogTitle>
        <DialogDescription>
          Only in {store.name}. Nothing changes in Shopify.
        </DialogDescription>
      </DialogHeader>
      <Field
        label="Name"
        name="name"
        required
        autoFocus
        hint="In the language of the store. Be descriptive: “Hunting Jackets”, not “Jackets”."
        defaultValue={current?.name}
      />
      <Field
        label="English name"
        name="nameEn"
        hint="Optional. Lets you find it by searching in English."
        defaultValue={current?.nameEn}
      />
      {!hasChildren && (
        <SelectField
          label="Placed under"
          name="parent"
          defaultValue={parent?.docId ?? ""}
        >
          <option value="">Home (first level)</option>
          {store.breadcrumbs
            .filter((b) => b.docId !== current?.docId)
            .map((b) => (
              <option key={b.id} value={b.docId}>
                {b.name}
              </option>
            ))}
        </SelectField>
      )}
      <SelectField
        label="Links to collection"
        name="collection"
        hint="Don't use sale, seasonal or camo-pattern collections."
        defaultValue={current?.collection?.docId ?? ""}
      >
        <option value="">Not created in Shopify yet</option>
        {collectionGroups(store).map((group) => (
          <optgroup key={group.id} label={group.name}>
            {group.collections
              .filter((c) => !used.has(c.docId))
              .map((c) => (
                <option key={c.id} value={c.docId}>
                  {c.inactive && "Inactive: "}
                  {c.title} (/{c.handle})
                </option>
              ))}
          </optgroup>
        ))}
      </SelectField>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="collectionPagesOnly"
          defaultChecked={current?.collectionPagesOnly}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          Only for collection pages
          <span className="block text-xs text-muted-foreground">
            Never used for products, e.g. “Hunting Gear by Pursuit”.
          </span>
        </span>
      </label>
      <FormError error={error} />
      <DialogFooter>
        <Cancel pending={pending} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : adding ? "Add breadcrumb" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Value of the "Directly under Home" option. */
const UNDER_HOME = "home"

function EditForm({
  action,
  place,
  pending,
  error,
  run,
}: FormProps & { action: Job["action"]; place: CatalogPlace }) {
  const { store } = place
  const adding = action === "add"

  // What the form saves: adding creates the level below the chosen item.
  const kind =
    place.type === "store" || (place.type === "main" && !adding)
      ? "main"
      : place.type === "main" || (place.type === "category" && !adding)
        ? "category"
        : "collection"
  const noun = {
    main: "main category",
    category: "category",
    collection: "collection",
  }[kind]

  const current = adding
    ? null
    : place.type === "main"
      ? place.main
      : place.type === "category"
        ? place.category
        : null
  const collection = place.type === "collection" ? place.collection : null
  const isAll = !adding && place.type === "category" && place.category.isAll
  // A collection that a breadcrumb links to has its place already.
  const linkedFrom = collection
    ? store.breadcrumbs
        .flatMap((b) => [b, ...b.children])
        .find((b) => b.collection?.docId === collection.docId)
    : undefined

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? "")
    const names = { name: value("name"), nameEn: value("nameEn") }
    run(() => {
      if (kind === "main")
        return saveMainCategory({
          ...names,
          ...(current ? { id: current.docId } : { storeId: store.docId }),
        })
      if (kind === "category")
        return saveCategory({
          ...names,
          id: current?.docId,
          mainCategoryId: Number(value("parent")),
        })
      return saveCollection({
        id: collection?.docId,
        title: value("title"),
        handle: value("handle"),
        categoryId: Number(value("parent")),
        placement: linkedFrom
          ? undefined
          : {
              breadcrumbId: Number(value("breadcrumb")) || null,
              underHome: value("breadcrumb") === UNDER_HOME,
            },
      })
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>
          {adding ? "Add" : "Edit"} {noun}
        </DialogTitle>
        <DialogDescription>
          Only in {store.name}.
          {kind === "collection" && " Nothing changes in Shopify."}
        </DialogDescription>
      </DialogHeader>

      {kind === "collection" ? (
        <>
          <Field
            label="Title"
            name="title"
            required
            autoFocus
            defaultValue={collection?.title}
          />
          <Field
            label="Handle"
            name="handle"
            required
            hint="The last part of its Shopify address, e.g. rain-jackets."
            defaultValue={collection?.handle}
          />
          <SelectField
            label="Category"
            name="parent"
            defaultValue={
              collection?.categoryId ??
              (place.type === "category" ? place.category.docId : undefined)
            }
          >
            {store.categories.map((main) => (
              <optgroup key={main.id} label={main.name}>
                {main.subcategories.map((sub) => (
                  <option key={sub.id} value={sub.docId}>
                    {sub.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>
          {linkedFrom ? (
            <p className="text-xs text-muted-foreground">
              The breadcrumb “{linkedFrom.name}” links to this collection.
            </p>
          ) : (
            <SelectField
              label="Breadcrumb"
              name="breadcrumb"
              hint="Where its page is shown in the breadcrumbs."
              defaultValue={
                collection?.underHome
                  ? UNDER_HOME
                  : (collection?.breadcrumbId ?? "")
              }
            >
              <option value="">Not placed</option>
              <option value={UNDER_HOME}>Directly under Home</option>
              {store.breadcrumbs
                .flatMap((top) => [
                  { id: top.docId, name: top.name },
                  ...top.children.map((child) => ({
                    id: child.docId,
                    name: `${top.name} › ${child.name}`,
                  })),
                ])
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </SelectField>
          )}
        </>
      ) : (
        <>
          <Field
            label="Name"
            name="name"
            required
            autoFocus
            hint="In the language of the store."
            defaultValue={current?.name}
          />
          <Field
            label="English name"
            name="nameEn"
            hint="Optional. Lets you find it by searching in English."
            defaultValue={current?.nameEn}
          />
          {kind === "category" &&
            (isAll ? (
              <input
                type="hidden"
                name="parent"
                value={place.type === "category" ? place.main.docId : ""}
              />
            ) : (
              <SelectField
                label="Main category"
                name="parent"
                defaultValue={
                  place.type === "main" || place.type === "category"
                    ? place.main.docId
                    : undefined
                }
              >
                {store.categories.map((main) => (
                  <option key={main.id} value={main.docId}>
                    {main.name}
                  </option>
                ))}
              </SelectField>
            ))}
        </>
      )}

      <FormError error={error} />
      <DialogFooter>
        <Cancel pending={pending} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : adding ? `Add ${noun}` : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

function DeleteForm({
  place,
  pending,
  error,
  run,
}: FormProps & { place: Place }) {
  if (place.type === "store" || place.type === "breadcrumbs") return null
  const { type } = place

  const noun = {
    main: "main category",
    category: "category",
    collection: "collection",
    breadcrumb: "breadcrumb",
  }[place.type]
  const { name, docId } =
    place.type === "main"
      ? place.main
      : place.type === "category"
        ? place.category
        : place.type === "breadcrumb"
          ? place.breadcrumb
          : { name: place.collection.title, docId: place.collection.docId }

  let contents = ""
  if (place.type === "main") {
    const subs = place.main.subcategories
    const collections = new Set(
      subs.flatMap((s) => s.collections.map((c) => c.docId))
    ).size
    contents = `its ${plural(subs.length, "category", "categories")} and ${plural(collections, "collection", "collections")} `
  } else if (place.type === "category") {
    const n = place.category.collections.length
    if (n > 0) contents = `its ${plural(n, "collection", "collections")} `
  } else if (place.type === "breadcrumb") {
    const n = place.breadcrumb.children.length
    if (n > 0)
      contents = `the ${plural(n, "breadcrumb", "breadcrumbs")} below it `
  }

  const placed =
    place.type === "breadcrumb"
      ? [place.breadcrumb, ...place.breadcrumb.children].reduce(
          (n, b) => n + b.placed.length,
          0
        )
      : 0
  const products =
    place.type === "breadcrumb"
      ? [place.breadcrumb, ...place.breadcrumb.children].reduce(
          (n, b) => n + b.products.length,
          0
        )
      : 0
  const categorized =
    place.type === "main"
      ? place.main.subcategories.reduce((n, s) => n + s.products.length, 0)
      : place.type === "category"
        ? place.category.products.length
        : 0

  return (
    <>
      <DialogHeader>
        <DialogTitle>Delete {noun}?</DialogTitle>
        <DialogDescription>
          This deletes{" "}
          <strong className="font-medium break-words text-foreground">
            {name}
          </strong>{" "}
          {contents && `and ${contents}`}from {place.store.name}. This can’t be
          undone. Nothing changes in Shopify.
          {placed > 0 &&
            ` ${plural(placed, "collection", "collections")} placed there will be kept, but without a place in the breadcrumbs.`}
          {products > 0 &&
            ` Its ${plural(products, "product", "products")} will be kept, but without a breadcrumb.`}
          {categorized > 0 &&
            ` Its ${plural(categorized, "product", "products")} will be kept, but without a category.`}
        </DialogDescription>
      </DialogHeader>
      <FormError error={error} />
      <DialogFooter>
        <Cancel pending={pending} />
        <Button
          variant="destructive"
          disabled={pending}
          onClick={() => run(() => deleteItem({ type, id: docId }))}
        >
          {pending ? "Deleting…" : "Delete"}
        </Button>
      </DialogFooter>
    </>
  )
}

const ADD_LABEL = {
  store: "Add main category",
  main: "Add category",
  category: "Add collection",
  breadcrumbs: "Add breadcrumb",
  breadcrumb: "Add breadcrumb below",
}

/** The "…" menu of an item. Signed out, it only has "Copy slug". */
export function ItemMenu({
  target,
  name,
  slug,
  isAll = false,
  canAdd = true,
  className,
}: {
  target: Target
  name: string
  /** The slug to copy: a collection's handle, or one made from a category's name. */
  slug?: string
  isAll?: boolean
  /** False for an item that can have nothing below it. */
  canAdd?: boolean
  className?: string
}) {
  const start = React.useContext(EditorContext)
  const { copied, copy } = useCopy()
  if (!start && !slug) return null
  const { type } = target
  const isRoot = type === "store" || type === "breadcrumbs"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={copied ? "Slug copied" : `Actions for ${name}`}
            className={cn("text-muted-foreground", className)}
          />
        }
      >
        {copied ? <Check /> : <MoreHorizontal />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        {slug && (
          <DropdownMenuItem onClick={() => copy(slug)}>
            <Copy /> Copy slug
          </DropdownMenuItem>
        )}
        {start && type !== "collection" && canAdd && (
          <DropdownMenuItem onClick={() => start("add", target)}>
            {type === "category" ? <FilePlus /> : <FolderPlus />}
            {ADD_LABEL[type]}
          </DropdownMenuItem>
        )}
        {start && !isRoot && (
          <DropdownMenuItem onClick={() => start("edit", target)}>
            <Pencil /> {type === "collection" ? "Edit or move" : "Edit"}
          </DropdownMenuItem>
        )}
        {start && !isRoot && !isAll && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => start("delete", target)}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
