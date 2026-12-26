"use client"

import * as React from "react"
import { ChevronsDownUp, ChevronsUpDown, Search } from "lucide-react"

import { ProductFile } from "@/components/breadcrumb-tree"
import { CopyNameButton } from "@/components/copy-button"
import { EnglishTooltip } from "@/components/english-tooltip"
import {
  type PrototypeVersion,
  VersionNav,
} from "@/components/prototype-version-nav"
import { StoreBadge } from "@/components/store-badge"
import { Button } from "@/components/ui/button"
import { Tree, TreeFolder } from "@/components/ui/file-tree"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { StoreCode } from "@/lib/categories"

type Named = { key: string; name: string; nameEn: string }
type Product = { title: string; handle: string; tags: string[] }
type Subcategory = Named & { products: Product[] }
type Category = Named & {
  /** It lists products again that have their place in another main category. */
  repeats?: boolean
  subcategories: Subcategory[]
}

/** The shape of data/prototype-category-tree/*.json. */
export type PrototypeTree = {
  store: string
  /** What `tags` of a product refer to. */
  tags: Named[]
  categories: Category[]
}

const subId = (cat: Category, sub: Subcategory) => `${cat.key}/${sub.key}`

/** How many different products there are; some are listed more than once. */
const countOf = (categories: Category[]) =>
  new Set(
    categories.flatMap((cat) =>
      cat.subcategories.flatMap((sub) => sub.products.map((p) => p.handle))
    )
  ).size

/** The list view of a proposed tree: main category › sub-category › products. */
export function PrototypeCategoryTree({
  tree,
  version,
}: {
  tree: PrototypeTree
  version: PrototypeVersion
}) {
  const [query, setQuery] = React.useState("")
  const [tag, setTag] = React.useState<string | null>(null)
  // Start with the sub-categories in view, and their products collapsed.
  const [open, setOpen] = React.useState<Set<string>>(
    () => new Set(tree.categories.map((cat) => cat.key))
  )

  const q = query.trim().toLowerCase()
  const filtering = q !== "" || tag !== null
  const includesQuery = (...texts: string[]) =>
    texts.some((text) => text.toLowerCase().includes(q))

  // A category that matches the search keeps everything below it.
  const visible = !filtering
    ? tree.categories
    : tree.categories
        .map((cat) => ({
          ...cat,
          subcategories: cat.subcategories
            .map((sub) => ({
              ...sub,
              products: sub.products.filter(
                (p) =>
                  (tag === null || p.tags.includes(tag)) &&
                  includesQuery(
                    cat.name,
                    cat.nameEn,
                    sub.name,
                    sub.nameEn,
                    p.title,
                    p.handle
                  )
              ),
            }))
            .filter((sub) => sub.products.length > 0),
        }))
        .filter((cat) => cat.subcategories.length > 0)

  const total = countOf(tree.categories)

  const isOpen = (id: string) => filtering || open.has(id)
  const toggle = (id: string, next: boolean) => {
    if (filtering) return // Everything that matches is shown.
    setOpen((prev) => {
      const ids = new Set(prev)
      if (next) ids.add(id)
      else ids.delete(id)
      return ids
    })
  }
  const expandAll = () =>
    setOpen(
      new Set(
        tree.categories.flatMap((cat) => [
          cat.key,
          ...cat.subcategories.map((sub) => subId(cat, sub)),
        ])
      )
    )

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-semibold">
              Prototype category tree {version}
              <StoreBadge code={tree.store as StoreCode} />
            </h1>
            <p className="text-sm text-muted-foreground">
              {total} products in {tree.categories.length} main categories. Each
              product has one place
              {tree.categories.some((cat) => cat.repeats) &&
                ", and can be listed again in the categories marked “Repeats products”"}
              .
            </p>
          </div>
          <VersionNav
            path="/prototype-category-tree"
            versions={["v1", "v2", "v3"]}
            version={version}
          />
        </header>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search categories and products"
              placeholder="Search categories, product titles or handles…"
              className="h-8 w-full rounded-lg border bg-background pr-2 pl-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </label>
          <div role="group" aria-label="Tags" className="flex gap-1.5">
            {tree.tags.map((t) => (
              <Button
                key={t.key}
                variant={tag === t.key ? "default" : "outline"}
                size="sm"
                aria-pressed={tag === t.key}
                title={t.nameEn}
                onClick={() => setTag(tag === t.key ? null : t.key)}
              >
                {t.name}
              </Button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={filtering}
            onClick={expandAll}
          >
            <ChevronsUpDown /> Expand all
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={filtering}
            onClick={() => setOpen(new Set())}
          >
            <ChevronsDownUp /> Collapse all
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Showing {countOf(visible)} of {total} products
        </p>

        <div className="rounded-xl border p-2">
          {visible.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No products match.
            </p>
          ) : (
            <Tree>
              {visible.map((cat) => (
                <TreeFolder
                  key={cat.key}
                  label={
                    <EnglishTooltip
                      name={cat.name}
                      nameEn={cat.nameEn}
                      className="font-medium"
                    />
                  }
                  labelAction={<CopyNameButton name={cat.name} />}
                  meta={
                    <>
                      {cat.repeats && (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          Repeats products
                        </span>
                      )}
                      <Count n={countOf([cat])} />
                    </>
                  }
                  open={isOpen(cat.key)}
                  onOpenChange={(o) => toggle(cat.key, o)}
                >
                  {cat.subcategories.map((sub) => (
                    <TreeFolder
                      key={sub.key}
                      level={1}
                      label={
                        <EnglishTooltip name={sub.name} nameEn={sub.nameEn} />
                      }
                      labelAction={<CopyNameButton name={sub.name} />}
                      meta={<Count n={sub.products.length} />}
                      open={isOpen(subId(cat, sub))}
                      onOpenChange={(o) => toggle(subId(cat, sub), o)}
                    >
                      {sub.products.map((p) => (
                        <ProductFile
                          key={p.handle}
                          product={p}
                          level={2}
                          meta={tree.tags
                            .filter((t) => p.tags.includes(t.key))
                            .map((t) => (
                              <span
                                key={t.key}
                                title={t.nameEn}
                                className="shrink-0 rounded-full border px-1.5 text-[11px] text-muted-foreground"
                              >
                                {t.name}
                              </span>
                            ))}
                        />
                      ))}
                    </TreeFolder>
                  ))}
                </TreeFolder>
              ))}
            </Tree>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}

/** How many products there are. */
export function Count({ n }: { n: number }) {
  return (
    <span
      className="shrink-0 rounded-full bg-muted px-1.5 font-mono text-[11px] text-muted-foreground tabular-nums"
      title="Products"
    >
      {n}
    </span>
  )
}
