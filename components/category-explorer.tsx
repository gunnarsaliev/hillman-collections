"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  Check,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  List,
  Network,
  Package,
  Search,
  X,
} from "lucide-react"

import {
  BreadcrumbTree,
  CategoryTrail,
  ProductGroup,
  Trail,
} from "@/components/breadcrumb-tree"
import { CategoryEditor, ItemMenu } from "@/components/category-editor"
import { CopyNameButton } from "@/components/copy-button"
import {
  ProductTable,
  productRows,
  rowMatches,
} from "@/components/product-table"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import { Button } from "@/components/ui/button"
import { Tree, TreeFile, TreeFolder } from "@/components/ui/file-tree"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  breadcrumbRootId,
  categoryTrailsByCollection,
  placedGroupId,
  productsGroupId,
  subProductsId,
  trailsByCollection,
  uncategorizedProductsId,
  underHomeId,
  unplacedId,
  unplacedProductsId,
} from "@/lib/breadcrumbs"
import type {
  BreadcrumbCollection,
  BreadcrumbSummary,
  CollectionSummary,
  ProductSummary,
  StoreCode,
  StoreSummary,
} from "@/lib/categories"
import { slugOf } from "@/lib/slug"
import { cn } from "@/lib/utils"

const CategoryGraph = dynamic(
  () => import("@/components/category-graph").then((m) => m.CategoryGraph),
  {
    ssr: false,
    loading: () => (
      <p className="p-6 text-center text-sm text-muted-foreground">
        Loading graph…
      </p>
    ),
  }
)

function Count({ n }: { n: number }) {
  return (
    <span className="shrink-0 rounded-full bg-muted px-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
      {n}
    </span>
  )
}

const VIEWS = [
  { id: "list", label: "List", icon: List },
  { id: "graph", label: "Graph", icon: Network },
  { id: "breadcrumbs", label: "Breadcrumbs", icon: ChevronRight },
  { id: "products", label: "Products", icon: Package },
] as const

const STATUSES = [
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
  { id: "all", label: "All" },
] as const

/** Tree ids of everything that can be opened in the breadcrumbs view. */
const breadcrumbIds = (stores: StoreSummary[]) =>
  stores.flatMap((store) => [
    breadcrumbRootId(store),
    underHomeId(store),
    unplacedId(store),
    unplacedProductsId(store),
    ...store.breadcrumbs.flatMap((b) => [
      b.id,
      placedGroupId(b),
      productsGroupId(b),
      ...b.children.flatMap((child) => [child.id, productsGroupId(child)]),
    ]),
  ])

type Props = {
  stores: StoreSummary[]
  totalCollections: number
  lastUpdated: string | null
  canEdit: boolean
}

export function CategoryExplorer({
  stores,
  totalCollections,
  lastUpdated,
  canEdit,
}: Props) {
  const [query, setQuery] = React.useState("")
  const [activeStores, setActiveStores] = React.useState<Set<StoreCode>>(
    () => new Set(stores.map((s) => s.code))
  )
  const [view, setView] = React.useState<(typeof VIEWS)[number]["id"]>("list")
  const [open, setOpen] = React.useState<Set<string>>(() => new Set())
  /** "active" also shows collections whose status is not known. */
  const [status, setStatus] =
    React.useState<(typeof STATUSES)[number]["id"]>("active")
  /** Show only collections with a place in the breadcrumbs. */
  const [onlyBreadcrumbs, setOnlyBreadcrumbs] = React.useState(false)
  const trails = React.useMemo(() => trailsByCollection(stores), [stores])
  const categoryTrails = React.useMemo(
    () => categoryTrailsByCollection(stores),
    [stores]
  )

  const q = query.trim().toLowerCase()

  // Apply store + text filters; a search keeps only the branches that match.
  const filtered = React.useMemo(() => {
    const filtering = q !== "" || onlyBreadcrumbs || status === "inactive"
    // Products have no status or place of their own, so those filters hide them.
    const showProducts = !onlyBreadcrumbs && status !== "inactive"
    const productsMatching = (items: ProductSummary[], all: boolean) =>
      !showProducts
        ? []
        : all
          ? items
          : items.filter(
              (p) =>
                p.title.toLowerCase().includes(q) ||
                p.handle.toLowerCase().includes(q)
            )
    const statusMatches = (c: CollectionSummary) =>
      status === "all" || c.inactive === (status === "inactive")
    return stores
      .filter((store) => activeStores.has(store.code))
      .map((store) => {
        const categories = store.categories
          .map((cat) => {
            const catMatches =
              cat.name.toLowerCase().includes(q) ||
              cat.nameEn.toLowerCase().includes(q)
            const visible = new Set<string>()
            for (const sub of cat.subcategories) {
              const subMatches =
                catMatches ||
                sub.name.toLowerCase().includes(q) ||
                sub.nameEn.toLowerCase().includes(q)
              for (const c of sub.collections) {
                if (
                  statusMatches(c) &&
                  (!onlyBreadcrumbs || trails.has(c.docId)) &&
                  (subMatches ||
                    c.title.toLowerCase().includes(q) ||
                    c.handle.toLowerCase().includes(q))
                )
                  visible.add(c.id)
              }
            }
            const subcategories = cat.subcategories
              .map((sub) => ({
                ...sub,
                products: productsMatching(
                  sub.products,
                  catMatches ||
                    sub.name.toLowerCase().includes(q) ||
                    sub.nameEn.toLowerCase().includes(q)
                ),
                // Keep new categories in view, but not ones emptied by the status filter.
                isNew: sub.collections.length === 0,
                collections: sub.collections.filter(
                  (c) =>
                    visible.has(c.id) &&
                    // Here, "All …" doesn't repeat the other categories.
                    (!onlyBreadcrumbs || c.categoryId === sub.docId)
                ),
              }))
              .filter(
                (sub) =>
                  sub.collections.length > 0 ||
                  sub.products.length > 0 ||
                  (sub.isNew &&
                    !onlyBreadcrumbs &&
                    status !== "inactive" &&
                    (catMatches ||
                      sub.name.toLowerCase().includes(q) ||
                      sub.nameEn.toLowerCase().includes(q)))
              )
            // The "All …" entry repeats the others, so count distinct collections.
            const count = visible.size
            const isNew = cat.subcategories.length === 0
            return { ...cat, subcategories, count, isNew }
          })
          .filter(
            (cat) => cat.subcategories.length > 0 || (cat.isNew && !filtering)
          )
        const count = categories.reduce((n, c) => n + c.count, 0)
        const uncategorizedProducts = productsMatching(
          store.uncategorizedProducts,
          false
        )
        return { ...store, categories, count, uncategorizedProducts }
      })
      .filter(
        (store) =>
          !filtering ||
          store.categories.length > 0 ||
          store.uncategorizedProducts.length > 0
      )
  }, [stores, activeStores, q, onlyBreadcrumbs, trails, status])

  // The breadcrumbs view: a match keeps the levels above it and everything below it.
  const breadcrumbStores = React.useMemo(() => {
    if (q === "") return stores.filter((store) => activeStores.has(store.code))
    const has = (...texts: (string | undefined)[]) =>
      texts.some((text) => text?.toLowerCase().includes(q))
    const matching = (items: BreadcrumbCollection[]) =>
      items.filter((c) => has(c.title, c.handle))
    const matchingProducts = (items: ProductSummary[]) =>
      items.filter((p) => has(p.title, p.handle))
    const search = (b: BreadcrumbSummary): BreadcrumbSummary[] => {
      if (has(b.name, b.nameEn, b.collection?.title, b.collection?.handle))
        return [b]
      const children = b.children.flatMap(search)
      const placed = matching(b.placed)
      const products = matchingProducts(b.products)
      return children.length + placed.length + products.length > 0
        ? [{ ...b, children, placed, products }]
        : []
    }
    return stores
      .filter((store) => activeStores.has(store.code))
      .map((store) => ({
        ...store,
        breadcrumbs: store.breadcrumbs.flatMap(search),
        underHome: matching(store.underHome),
        // Only listed for stores that have breadcrumbs.
        unplaced: store.breadcrumbs.length > 0 ? matching(store.unplaced) : [],
        unplacedProducts: matchingProducts(store.unplacedProducts),
      }))
      .filter(
        (store) =>
          store.breadcrumbs.length +
            store.underHome.length +
            store.unplaced.length +
            store.unplacedProducts.length >
          0
      )
  }, [stores, activeStores, q])
  const visibleBreadcrumbs = breadcrumbStores
    .flatMap((s) => s.breadcrumbs)
    .flatMap((b) => [b, ...b.children])
  const missing = visibleBreadcrumbs.filter((b) => !b.collection).length
  const inactive = visibleBreadcrumbs.filter(
    (b) => b.collection?.inactive
  ).length

  const products = React.useMemo(
    () =>
      productRows(
        stores.filter((store) => activeStores.has(store.code))
      ).filter((row) => q === "" || rowMatches(row, q)),
    [stores, activeStores, q]
  )
  const totalProducts = React.useMemo(
    () => productRows(stores).length,
    [stores]
  )

  const visibleCount = filtered.reduce((n, c) => n + c.count, 0)
  const searching = q !== ""

  const allIds = React.useMemo(
    () =>
      filtered.flatMap((store) => [
        store.code,
        uncategorizedProductsId(store),
        ...store.categories.flatMap((c) => [
          c.id,
          ...c.subcategories.flatMap((s) => [s.id, subProductsId(s)]),
        ]),
      ]),
    [filtered]
  )

  const isOpen = (id: string) => searching || open.has(id)
  const toggle = (id: string, next: boolean) =>
    setOpen((prev) => {
      const s = new Set(prev)
      if (next) s.add(id)
      else s.delete(id)
      return s
    })

  const reveal = (path: string[]) => {
    // A search could hide what was just added.
    setQuery("")
    if (view !== "breadcrumbs") {
      setOnlyBreadcrumbs(false)
      if (status === "inactive") setStatus("active")
    }
    setOpen((prev) => new Set([...prev, ...path]))
  }

  const toggleOnlyBreadcrumbs = () => {
    setOnlyBreadcrumbs(!onlyBreadcrumbs)
    if (onlyBreadcrumbs) return
    // Start collapsed, but leave the breadcrumbs view as it is.
    setOpen(
      (prev) => new Set(breadcrumbIds(stores).filter((id) => prev.has(id)))
    )
  }

  const toggleStore = (code: StoreCode) =>
    setActiveStores((prev) => {
      const s = new Set(prev)
      if (s.has(code)) s.delete(code)
      else s.add(code)
      return s
    })

  return (
    <CategoryEditor stores={stores} canEdit={canEdit} onAdded={reveal}>
      <TooltipProvider delay={300}>
        <div className="flex flex-col gap-4">
          <header className="flex flex-col items-start justify-between gap-4 sm:flex-row">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold tracking-tight">
                Hillman Shopify collections
              </h1>
              <p className="text-sm text-muted-foreground">
                {totalCollections} collections from {stores.length} stores,
                grouped by store and category.
                {lastUpdated && ` Last updated ${lastUpdated}.`}
                {!canEdit && (
                  <>
                    {" "}
                    <Link
                      href="/admin/login?redirect=/"
                      prefetch={false}
                      className="underline underline-offset-4 hover:text-foreground"
                    >
                      Sign in to edit
                    </Link>
                  </>
                )}
              </p>
            </div>
            <div
              role="group"
              aria-label="View"
              className="inline-flex shrink-0 rounded-lg border p-0.5"
            >
              {VIEWS.map(({ id: v, label, icon: Icon }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    view === v
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">Stores:</span>
            {stores.map((s) => {
              const on = activeStores.has(s.code)
              return (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => toggleStore(s.code)}
                  aria-pressed={on}
                  title={`${s.name} (${s.collectionCount} collections)`}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-opacity",
                    on ? "border-border" : "border-dashed opacity-40"
                  )}
                >
                  <StoreBadge code={s.code} />
                  <span className="text-muted-foreground tabular-nums">
                    {s.collectionCount}
                  </span>
                </button>
              )
            })}
            <Button
              variant="ghost"
              size="xs"
              onClick={() =>
                setActiveStores(
                  activeStores.size === stores.length
                    ? new Set()
                    : new Set(stores.map((s) => s.code))
                )
              }
            >
              {activeStores.size === stores.length ? "None" : "All"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-60 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search categories, collection titles or handles…"
                className="h-8 w-full rounded-lg border bg-background pr-8 pl-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </label>
            {(view === "list" || view === "graph") && (
              <div
                role="group"
                aria-label="Online Store status"
                className="inline-flex shrink-0 rounded-lg border p-0.5"
              >
                {STATUSES.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStatus(id)}
                    aria-pressed={status === id}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-medium transition-colors",
                      status === id
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {(view === "list" || view === "graph") && (
              <Button
                variant={onlyBreadcrumbs ? "default" : "outline"}
                size="sm"
                aria-pressed={onlyBreadcrumbs}
                title="Show only collections with a place in the breadcrumbs"
                onClick={toggleOnlyBreadcrumbs}
              >
                {onlyBreadcrumbs && <Check />} In breadcrumbs
              </Button>
            )}
            {view !== "products" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setOpen(new Set([...allIds, ...breadcrumbIds(stores)]))
                  }
                >
                  <ChevronsUpDown /> Expand all
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(new Set())}
                >
                  <ChevronsDownUp /> Collapse all
                </Button>
              </>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {view === "products" ? (
              <>
                Showing {products.length} of {totalProducts} products
                {products.some((r) => !r.sub) &&
                  `, ${products.filter((r) => !r.sub).length} without a category`}
              </>
            ) : view === "breadcrumbs" ? (
              <>
                {visibleBreadcrumbs.length} breadcrumbs
                {missing > 0 && `, ${missing} without a collection`}
                {inactive > 0 && `, ${inactive} with an inactive collection`}
              </>
            ) : (
              <>
                Showing {visibleCount} of {totalCollections} collections
              </>
            )}
          </p>

          {/* The graph needs room for five columns, so it breaks out of the page width. */}
          <div
            className={cn(
              "rounded-xl border",
              view !== "graph"
                ? "p-2"
                : "relative left-1/2 w-[calc(100vw-3rem)] -translate-x-1/2 overflow-hidden"
            )}
          >
            {view === "products" ? (
              products.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  No products match.
                </p>
              ) : (
                <ProductTable
                  rows={products}
                  showStore={activeStores.size > 1}
                />
              )
            ) : view === "breadcrumbs" ? (
              breadcrumbStores.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  No breadcrumbs match.
                </p>
              ) : (
                <BreadcrumbTree
                  stores={breadcrumbStores}
                  isOpen={isOpen}
                  onToggle={toggle}
                />
              )
            ) : filtered.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No collections match.
              </p>
            ) : view === "graph" ? (
              <CategoryGraph
                stores={filtered}
                isOpen={isOpen}
                onToggle={toggle}
                resetKey={`${q}|${[...activeStores].sort().join()}|${onlyBreadcrumbs}|${status}`}
              />
            ) : (
              <Tree>
                {filtered.map((store) => (
                  <TreeFolder
                    key={store.code}
                    label={
                      <span className="flex items-center gap-2 font-semibold">
                        <StoreBadge code={store.code} />
                        {store.name}
                      </span>
                    }
                    labelAction={<CopyNameButton name={store.name} />}
                    meta={<Count n={store.count} />}
                    actions={
                      <ItemMenu
                        target={{ type: "store", docId: store.docId }}
                        name={store.name}
                      />
                    }
                    open={isOpen(store.code)}
                    onOpenChange={(o) => toggle(store.code, o)}
                  >
                    {store.categories.map((cat) => (
                      <TreeFolder
                        key={cat.id}
                        level={1}
                        label={
                          <EnglishTooltip
                            name={cat.name}
                            nameEn={cat.nameEn}
                            className="font-medium"
                          />
                        }
                        labelAction={<CopyNameButton name={cat.name} />}
                        meta={<Count n={cat.count} />}
                        actions={
                          <ItemMenu
                            target={{ type: "main", docId: cat.docId }}
                            name={cat.name}
                            slug={slugOf(cat.name, store.language)}
                          />
                        }
                        open={isOpen(cat.id)}
                        onOpenChange={(o) => toggle(cat.id, o)}
                      >
                        {cat.subcategories.map((sub) => (
                          <TreeFolder
                            key={sub.id}
                            level={2}
                            label={
                              <EnglishTooltip
                                name={sub.name}
                                nameEn={sub.nameEn}
                                className={cn(sub.isAll && "font-medium")}
                              />
                            }
                            labelAction={<CopyNameButton name={sub.name} />}
                            meta={<Count n={sub.collections.length} />}
                            actions={
                              <ItemMenu
                                target={{ type: "category", docId: sub.docId }}
                                name={sub.name}
                                slug={slugOf(sub.name, store.language)}
                                isAll={sub.isAll}
                              />
                            }
                            open={isOpen(sub.id)}
                            onOpenChange={(o) => toggle(sub.id, o)}
                          >
                            {sub.collections.length === 0 &&
                              sub.products.length === 0 && (
                                <li className="py-1 pl-20 text-xs text-muted-foreground">
                                  No collections yet
                                </li>
                              )}
                            {sub.collections.map((c) => (
                              <TreeFile key={c.id} level={3}>
                                <span className="flex min-w-0 flex-1 flex-col">
                                  <span className="flex items-center gap-1">
                                    <span className="truncate" title={c.title}>
                                      {c.title}
                                    </span>
                                    <CopyNameButton name={c.title} />
                                  </span>
                                  {onlyBreadcrumbs && (
                                    <Trail items={trails.get(c.docId) ?? []} />
                                  )}
                                  {/* Under "All …" the tree doesn't show the collection's own category. */}
                                  {(onlyBreadcrumbs || sub.isAll) &&
                                    categoryTrails.has(c.docId) && (
                                      <CategoryTrail
                                        items={categoryTrails.get(c.docId)!}
                                      />
                                    )}
                                </span>
                                {c.inactive && (
                                  <span className="shrink-0 rounded-full border px-1.5 text-[11px] text-muted-foreground">
                                    Inactive
                                  </span>
                                )}
                                <span
                                  className="hidden max-w-64 truncate font-mono text-[11px] text-muted-foreground md:inline"
                                  title={c.handle}
                                >
                                  /{c.handle}
                                </span>
                                {c.productCount !== null && (
                                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                                    {c.productCount} products
                                  </span>
                                )}
                                <ItemMenu
                                  target={{
                                    type: "collection",
                                    docId: c.docId,
                                  }}
                                  name={c.title}
                                  slug={c.handle}
                                  className="-my-1 -mr-1"
                                />
                              </TreeFile>
                            ))}
                            <ProductGroup
                              name="Products"
                              items={sub.products}
                              level={3}
                              open={isOpen(subProductsId(sub))}
                              onOpenChange={(o) =>
                                toggle(subProductsId(sub), o)
                              }
                            />
                          </TreeFolder>
                        ))}
                      </TreeFolder>
                    ))}
                    <ProductGroup
                      name="Products without a category"
                      items={store.uncategorizedProducts}
                      level={1}
                      warning="No category"
                      open={isOpen(uncategorizedProductsId(store))}
                      onOpenChange={(o) =>
                        toggle(uncategorizedProductsId(store), o)
                      }
                    />
                  </TreeFolder>
                ))}
              </Tree>
            )}
          </div>
        </div>
      </TooltipProvider>
    </CategoryEditor>
  )
}
