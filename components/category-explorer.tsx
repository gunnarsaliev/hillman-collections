"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  ChevronsDownUp,
  ChevronsUpDown,
  List,
  Network,
  Search,
  X,
} from "lucide-react"

import { CategoryEditor, ItemMenu } from "@/components/category-editor"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import { Button } from "@/components/ui/button"
import { Tree, TreeFile, TreeFolder } from "@/components/ui/file-tree"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { StoreCode, StoreSummary } from "@/lib/categories"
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
  const [view, setView] = React.useState<"list" | "graph">("list")
  const [open, setOpen] = React.useState<Set<string>>(() => new Set())

  const q = query.trim().toLowerCase()

  // Apply store + text filters; a search keeps only the branches that match.
  const filtered = React.useMemo(() => {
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
                  subMatches ||
                  c.title.toLowerCase().includes(q) ||
                  c.handle.toLowerCase().includes(q)
                )
                  visible.add(c.id)
              }
            }
            const subcategories = cat.subcategories
              .map((sub) => ({
                ...sub,
                collections: sub.collections.filter((c) => visible.has(c.id)),
              }))
              .filter(
                (sub) =>
                  catMatches ||
                  sub.collections.length > 0 ||
                  sub.name.toLowerCase().includes(q) ||
                  sub.nameEn.toLowerCase().includes(q)
              )
            // The "All …" entry repeats the others, so count distinct collections.
            const count = visible.size
            return { ...cat, subcategories, count }
          })
          .filter((cat) => q === "" || cat.subcategories.length > 0)
        const count = categories.reduce((n, c) => n + c.count, 0)
        return { ...store, categories, count }
      })
      .filter((store) => q === "" || store.categories.length > 0)
  }, [stores, activeStores, q])

  const visibleCount = filtered.reduce((n, c) => n + c.count, 0)
  const searching = q !== ""

  const allIds = React.useMemo(
    () =>
      filtered.flatMap((store) => [
        store.code,
        ...store.categories.flatMap((c) => [
          c.id,
          ...c.subcategories.map((s) => s.id),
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
    setOpen((prev) => new Set([...prev, ...path]))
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
          <header className="flex items-start justify-between gap-4">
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
              {(["list", "graph"] as const).map((v) => {
                const Icon = v === "list" ? List : Network
                return (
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
                    {v === "list" ? "List" : "Graph"}
                  </button>
                )
              })}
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpen(new Set(allIds))}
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
          </div>

          <p className="text-xs text-muted-foreground">
            Showing {visibleCount} of {totalCollections} collections
          </p>

          {/* The graph needs room for five columns, so it breaks out of the page width. */}
          <div
            className={cn(
              "rounded-xl border",
              view === "list"
                ? "p-2"
                : "relative left-1/2 w-[calc(100vw-3rem)] -translate-x-1/2 overflow-hidden"
            )}
          >
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No collections match.
              </p>
            ) : view === "graph" ? (
              <CategoryGraph
                stores={filtered}
                isOpen={isOpen}
                onToggle={toggle}
                resetKey={`${q}|${[...activeStores].sort().join()}`}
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
                        meta={<Count n={cat.count} />}
                        actions={
                          <ItemMenu
                            target={{ type: "main", docId: cat.docId }}
                            name={cat.name}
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
                            meta={<Count n={sub.collections.length} />}
                            actions={
                              <ItemMenu
                                target={{ type: "category", docId: sub.docId }}
                                name={sub.name}
                                isAll={sub.isAll}
                              />
                            }
                            open={isOpen(sub.id)}
                            onOpenChange={(o) => toggle(sub.id, o)}
                          >
                            {sub.collections.length === 0 && (
                              <li className="py-1 pl-20 text-xs text-muted-foreground">
                                No collections yet
                              </li>
                            )}
                            {sub.collections.map((c) => (
                              <TreeFile key={c.id} level={3}>
                                <span
                                  className="min-w-0 flex-1 truncate"
                                  title={c.title}
                                >
                                  {c.title}
                                </span>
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
                                  className="-my-1 -mr-1"
                                />
                              </TreeFile>
                            ))}
                          </TreeFolder>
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
    </CategoryEditor>
  )
}
