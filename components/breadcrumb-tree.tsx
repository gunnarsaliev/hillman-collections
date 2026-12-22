"use client"

import { Package, TriangleAlert } from "lucide-react"

import { ItemMenu } from "@/components/category-editor"
import { CopyNameButton } from "@/components/copy-button"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import { Tree, TreeFile, TreeFolder } from "@/components/ui/file-tree"
import {
  breadcrumbRootId,
  placedGroupId,
  productsGroupId,
  trailOf,
  underHomeId,
  unplacedId,
  unplacedProductsId,
} from "@/lib/breadcrumbs"
import type {
  BreadcrumbCollection,
  BreadcrumbSummary,
  ProductSummary,
  StoreLanguage,
  StoreSummary,
} from "@/lib/categories"
import { slugOf } from "@/lib/slug"
import { cn } from "@/lib/utils"

export function Trail({ items }: { items: string[] }) {
  const text = items.join(" › ")
  return (
    <span title={text} className="truncate text-[11px] text-muted-foreground">
      {text}
    </span>
  )
}

export function Warning({ title, children }: React.ComponentProps<"span">) {
  return (
    <span
      title={title}
      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400"
    >
      <TriangleAlert className="size-3.5" /> {children}
    </span>
  )
}

/** A folder of products, left out when there are none. */
export function ProductGroup({
  name,
  items,
  level,
  warning,
  open,
  onOpenChange,
}: {
  name: string
  items: ProductSummary[]
  level: number
  /** Shown next to the name, for products that lack something. */
  warning?: React.ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (items.length === 0) return null
  return (
    <TreeFolder
      level={level}
      label={
        <span className="text-muted-foreground">
          {name} ({items.length})
        </span>
      }
      meta={warning && <Warning>{warning}</Warning>}
      open={open}
      onOpenChange={onOpenChange}
    >
      {items.map((p) => (
        <TreeFile
          key={p.docId}
          level={level + 1}
          icon={<Package className="size-4 shrink-0 text-muted-foreground" />}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-1">
              <span className="truncate" title={p.title}>
                {p.title}
              </span>
              <CopyNameButton name={p.title} />
            </span>
            <span className="flex items-center gap-1">
              <span
                className="truncate font-mono text-[11px] text-muted-foreground"
                title={p.handle}
              >
                /{p.handle}
              </span>
              <CopyNameButton name={p.handle} what="slug" />
            </span>
          </span>
        </TreeFile>
      ))}
    </TreeFolder>
  )
}

function Link({ collection }: Pick<BreadcrumbSummary, "collection">) {
  if (!collection) return <Warning>Collection missing</Warning>
  return (
    <>
      {collection.inactive && (
        <Warning title="This collection is not shown in the Online Store">
          Collection inactive
        </Warning>
      )}
      <span
        className="hidden max-w-64 truncate font-mono text-[11px] text-muted-foreground md:inline"
        title={`${collection.title}\n/${collection.handle}`}
      >
        /{collection.handle}
      </span>
    </>
  )
}

type Props = {
  stores: StoreSummary[]
  isOpen: (id: string) => boolean
  onToggle: (id: string, next: boolean) => void
}

/**
 * The breadcrumb levels of each store, with the trail its products would show and the
 * other collection pages placed under each level.
 */
export function BreadcrumbTree({ stores, isOpen, onToggle }: Props) {
  const collections = (items: BreadcrumbCollection[], level: number) =>
    items.map((c) => (
      <TreeFile key={c.docId} level={level}>
        <span className="flex min-w-0 flex-1 items-center gap-1">
          <span className="truncate" title={c.title}>
            {c.title}
          </span>
          <CopyNameButton name={c.title} />
        </span>
        <Link collection={c} />
        <ItemMenu
          target={{ type: "collection", docId: c.docId }}
          name={c.title}
          slug={c.handle}
          className="-my-1 -mr-1"
        />
      </TreeFile>
    ))

  const productGroup = (
    id: string,
    name: string,
    items: ProductSummary[],
    level: number,
    warning = false
  ) => (
    <ProductGroup
      key={id}
      name={name}
      items={items}
      level={level}
      warning={warning && "No breadcrumb"}
      open={isOpen(id)}
      onOpenChange={(o) => onToggle(id, o)}
    />
  )

  const group = (
    id: string,
    name: string,
    items: BreadcrumbCollection[],
    level: number,
    warning = false
  ) =>
    items.length > 0 && (
      <TreeFolder
        key={id}
        level={level}
        label={
          <span className="text-muted-foreground">
            {name} ({items.length})
          </span>
        }
        meta={warning && <Warning>No breadcrumb</Warning>}
        open={isOpen(id)}
        onOpenChange={(o) => onToggle(id, o)}
      >
        {collections(items, level + 1)}
      </TreeFolder>
    )

  const level = (
    breadcrumb: BreadcrumbSummary,
    parent: BreadcrumbSummary | null,
    language: StoreLanguage
  ) => {
    const { id, children, placed, products } = breadcrumb
    const depth = parent ? 2 : 1
    const name = (
      <EnglishTooltip
        name={breadcrumb.name}
        nameEn={breadcrumb.nameEn}
        className={cn("truncate", !parent && "font-medium")}
      />
    )
    const copyName = <CopyNameButton name={breadcrumb.name} />
    const description = breadcrumb.collectionPagesOnly ? (
      <span className="truncate text-[11px] text-muted-foreground">
        Only for collection pages
      </span>
    ) : (
      // Products belong to the most specific level.
      children.length === 0 && (
        <Trail
          items={[...trailOf(breadcrumb, parent, language), "[Product name]"]}
        />
      )
    )
    const menu = (
      <ItemMenu
        target={{ type: "breadcrumb", docId: breadcrumb.docId }}
        name={breadcrumb.name}
        // Without a collection, a slug for the one to create.
        slug={
          breadcrumb.collection?.handle ?? slugOf(breadcrumb.name, language)
        }
        canAdd={!parent}
      />
    )
    if (children.length === 0 && placed.length === 0 && products.length === 0)
      return (
        <TreeFile key={id} level={depth}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-1">
              {name}
              {copyName}
            </span>
            {description}
          </span>
          <Link collection={breadcrumb.collection} />
          {menu}
        </TreeFile>
      )
    return (
      <TreeFolder
        key={id}
        level={depth}
        label={name}
        labelAction={copyName}
        description={description}
        meta={
          <>
            {children.length === 0 && placed.length > 0 && (
              <span
                className="shrink-0 rounded-full bg-muted px-1.5 font-mono text-[11px] text-muted-foreground tabular-nums"
                title="Other collections placed here"
              >
                +{placed.length}
              </span>
            )}
            <Link collection={breadcrumb.collection} />
          </>
        }
        actions={menu}
        open={isOpen(id)}
        onOpenChange={(o) => onToggle(id, o)}
      >
        {children.map((child) => level(child, breadcrumb, language))}
        {children.length === 0
          ? collections(placed, depth + 1)
          : group(
              placedGroupId(breadcrumb),
              "Other collections",
              placed,
              depth + 1
            )}
        {productGroup(
          productsGroupId(breadcrumb),
          "Products",
          products,
          depth + 1
        )}
      </TreeFolder>
    )
  }

  return (
    <Tree>
      {stores.map((store) => {
        const rootId = breadcrumbRootId(store)
        const { coverage } = store
        const started =
          store.breadcrumbs.length > 0 || store.coverage.placed > 0
        return (
          <TreeFolder
            key={store.code}
            label={
              <span className="flex items-center gap-2 font-semibold">
                <StoreBadge code={store.code} />
                {store.name}
              </span>
            }
            labelAction={<CopyNameButton name={store.name} />}
            meta={
              started && (
                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                  {coverage.placed} of {coverage.total} active placed
                </span>
              )
            }
            actions={
              <ItemMenu
                target={{ type: "breadcrumbs", docId: store.docId }}
                name={store.name}
              />
            }
            open={isOpen(rootId)}
            onOpenChange={(o) => onToggle(rootId, o)}
          >
            {!started && (
              <li className="py-1 pl-12 text-xs text-muted-foreground">
                No breadcrumbs yet
              </li>
            )}
            {store.breadcrumbs.map((top) => level(top, null, store.language))}
            {group(
              underHomeId(store),
              "Directly under Home",
              store.underHome,
              1
            )}
            {started &&
              group(
                unplacedId(store),
                "Not placed yet",
                store.unplaced,
                1,
                true
              )}
            {productGroup(
              unplacedProductsId(store),
              "Products without a breadcrumb",
              store.unplacedProducts,
              1,
              true
            )}
          </TreeFolder>
        )
      })}
    </Tree>
  )
}
