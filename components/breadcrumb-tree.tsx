"use client"

import * as React from "react"
import { Package, TriangleAlert } from "lucide-react"

import { ItemMenu } from "@/components/category-editor"
import { CopyNameButton } from "@/components/copy-button"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Tree, TreeFile, TreeFolder } from "@/components/ui/file-tree"
import {
  breadcrumbRootId,
  productsGroupId,
  trailOf,
  type TrailItem,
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

/**
 * A category trail, e.g. Home › Hunting Clothing › Hunting Jackets, with the English
 * names on hover. `copy` adds a button to copy the name of each category.
 */
export function CategoryTrail({
  items,
  copy = false,
  className,
}: {
  items: TrailItem[]
  copy?: boolean
  className?: string
}) {
  return (
    <Breadcrumb className={className}>
      <BreadcrumbList className="text-[11px]">
        {items.map((item, i) => {
          const last = i === items.length - 1
          const name = (
            <EnglishTooltip
              name={item.name}
              nameEn={item.nameEn}
              className="truncate"
            />
          )
          return (
            <React.Fragment key={i}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {last ? <BreadcrumbPage>{name}</BreadcrumbPage> : name}
                {copy && i > 0 && <CopyNameButton name={item.name} />}
              </BreadcrumbItem>
            </React.Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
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

/** A product with its slug. */
export function ProductFile({
  product: p,
  level,
  meta,
}: {
  product: Pick<ProductSummary, "title" | "handle">
  level: number
  /** Shown at the end of the row. */
  meta?: React.ReactNode
}) {
  return (
    <TreeFile
      level={level}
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
      {meta}
    </TreeFile>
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
        <ProductFile key={p.docId} product={p} level={level + 1} />
      ))}
    </TreeFolder>
  )
}

/** The collection a level links to, with a warning if it is missing or inactive. */
export function CollectionLink({
  collection,
}: {
  collection: Omit<BreadcrumbCollection, "docId"> | null
}) {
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
 * The breadcrumb trails of each store: main level › sub-level › products. A product is
 * on one sub-level only.
 */
export function BreadcrumbTree({ stores, isOpen, onToggle }: Props) {
  const level = (
    breadcrumb: BreadcrumbSummary,
    parent: BreadcrumbSummary | null,
    language: StoreLanguage
  ) => {
    const { id, children, products } = breadcrumb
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
      parent && (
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
    const count = parent
      ? products.length
      : children.reduce((n, c) => n + c.products.length, 0) + products.length
    if (children.length === 0 && products.length === 0)
      return (
        <TreeFile key={id} level={depth}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-1">
              {name}
              {copyName}
            </span>
            {description}
          </span>
          {!parent && (
            <span className="shrink-0 text-[11px] text-muted-foreground">
              No sub-levels
            </span>
          )}
          <CollectionLink collection={breadcrumb.collection} />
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
            <span
              className="shrink-0 rounded-full bg-muted px-1.5 font-mono text-[11px] text-muted-foreground tabular-nums"
              title="Products"
            >
              {count}
            </span>
            <CollectionLink collection={breadcrumb.collection} />
          </>
        }
        actions={menu}
        open={isOpen(id)}
        onOpenChange={(o) => onToggle(id, o)}
      >
        {children.map((child) => level(child, breadcrumb, language))}
        {parent ? (
          products.map((p) => (
            <ProductFile key={p.docId} product={p} level={depth + 1} />
          ))
        ) : (
          // Products belong on a sub-level, never on a main level.
          <ProductGroup
            name="Products on the main level"
            items={products}
            level={depth + 1}
            warning="Needs a sub-level"
            open={isOpen(productsGroupId(breadcrumb))}
            onOpenChange={(o) => onToggle(productsGroupId(breadcrumb), o)}
          />
        )}
      </TreeFolder>
    )
  }

  return (
    <Tree>
      {stores.map((store) => {
        const rootId = breadcrumbRootId(store)
        const placed = store.breadcrumbs.reduce(
          (n, b) => n + b.children.reduce((m, c) => m + c.products.length, 0),
          0
        )
        const total =
          placed +
          store.breadcrumbs.reduce(
            (n, b) => n + b.products.length,
            store.unplacedProducts.length
          )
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
              total > 0 && (
                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                  {placed} of {total} products placed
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
            {store.breadcrumbs.length === 0 && (
              <li className="py-1 pl-12 text-xs text-muted-foreground">
                No breadcrumbs yet
              </li>
            )}
            {store.breadcrumbs.map((top) => level(top, null, store.language))}
            <ProductGroup
              name="Products without a breadcrumb"
              items={store.unplacedProducts}
              level={1}
              warning="No breadcrumb"
              open={isOpen(unplacedProductsId(store))}
              onOpenChange={(o) => onToggle(unplacedProductsId(store), o)}
            />
          </TreeFolder>
        )
      })}
    </Tree>
  )
}
