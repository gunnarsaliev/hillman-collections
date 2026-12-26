"use client"

import * as React from "react"
import { ChevronsDownUp, ChevronsUpDown, Search } from "lucide-react"

import {
  CollectionLink,
  ProductFile,
  Trail,
} from "@/components/breadcrumb-tree"
import { CopyNameButton } from "@/components/copy-button"
import { EnglishTooltip } from "@/components/english-tooltip"
import { Count } from "@/components/prototype-category-tree"
import {
  type PrototypeVersion,
  VersionNav,
} from "@/components/prototype-version-nav"
import { StoreBadge } from "@/components/store-badge"
import { Button } from "@/components/ui/button"
import { Tree, TreeFolder } from "@/components/ui/file-tree"
import { TooltipProvider } from "@/components/ui/tooltip"
import { categoryTrailOf } from "@/lib/breadcrumbs"
import type { StoreCode, StoreLanguage } from "@/lib/categories"

type Level = {
  name: string
  nameEn: string
  /** What the level links to, or null if that collection doesn't exist yet. */
  collection: { title: string; handle: string; inactive: boolean } | null
}
type SubLevel = Level & { products: { title: string; handle: string }[] }
type MainLevel = Level & { children: SubLevel[] }

/** The shape of data/prototype-breadcrumbs/*.json. */
export type PrototypeBreadcrumbsData = {
  store: string
  breadcrumbs: MainLevel[]
}

const subId = (main: MainLevel, sub: SubLevel) => `${main.name}/${sub.name}`

const countOf = (mains: MainLevel[]) =>
  mains.reduce(
    (n, main) => n + main.children.reduce((m, s) => m + s.products.length, 0),
    0
  )

/** Proposed trails: Home › main level › sub-level › product. A product has one trail. */
export function PrototypeBreadcrumbs({
  data,
  language,
  version,
}: {
  data: PrototypeBreadcrumbsData
  language: StoreLanguage
  version: PrototypeVersion
}) {
  const { breadcrumbs } = data
  const [query, setQuery] = React.useState("")
  // Start with the sub-levels in view, and their products collapsed.
  const [open, setOpen] = React.useState<Set<string>>(
    () => new Set(breadcrumbs.map((main) => main.name))
  )

  const q = query.trim().toLowerCase()
  // A level that matches the search keeps everything below it.
  const visible = !q
    ? breadcrumbs
    : breadcrumbs
        .map((main) => ({
          ...main,
          children: main.children
            .map((sub) => ({
              ...sub,
              products: sub.products.filter((p) =>
                [
                  main.name,
                  main.nameEn,
                  sub.name,
                  sub.nameEn,
                  p.title,
                  p.handle,
                ].some((text) => text.toLowerCase().includes(q))
              ),
            }))
            .filter((sub) => sub.products.length > 0),
        }))
        .filter((main) => main.children.length > 0)

  const total = countOf(breadcrumbs)
  const levels = breadcrumbs.flatMap((main) => [main, ...main.children])
  const missing = levels.filter((level) => !level.collection).length
  const inactive = levels.filter((level) => level.collection?.inactive).length

  const isOpen = (id: string) => q !== "" || open.has(id)
  const toggle = (id: string, next: boolean) => {
    if (q) return // Everything that matches is shown.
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
        breadcrumbs.flatMap((main) => [
          main.name,
          ...main.children.map((sub) => subId(main, sub)),
        ])
      )
    )

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-semibold">
              Prototype breadcrumbs {version}
              <StoreBadge code={data.store as StoreCode} />
            </h1>
            <p className="text-sm text-muted-foreground">
              {total} products in {breadcrumbs.length} main levels. Each product
              has one trail, which ends on a sub-level.
            </p>
          </div>
          <VersionNav
            path="/prototype-breadcrumbs"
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
              aria-label="Search breadcrumbs and products"
              placeholder="Search breadcrumbs, product titles or handles…"
              className="h-8 w-full rounded-lg border bg-background pr-2 pl-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </label>
          <Button
            variant="outline"
            size="sm"
            disabled={q !== ""}
            onClick={expandAll}
          >
            <ChevronsUpDown /> Expand all
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={q !== ""}
            onClick={() => setOpen(new Set())}
          >
            <ChevronsDownUp /> Collapse all
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Showing {countOf(visible)} of {total} products. {levels.length}{" "}
          breadcrumbs
          {missing > 0 && `, ${missing} without a collection`}
          {inactive > 0 && `, ${inactive} with an inactive collection`}
        </p>

        <div className="rounded-xl border p-2">
          {visible.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No breadcrumbs match.
            </p>
          ) : (
            <Tree>
              {visible.map((main) => (
                <TreeFolder
                  key={main.name}
                  label={
                    <EnglishTooltip
                      name={main.name}
                      nameEn={main.nameEn}
                      className="font-medium"
                    />
                  }
                  labelAction={<CopyNameButton name={main.name} />}
                  meta={
                    <>
                      <CollectionLink collection={main.collection} />
                      <Count n={countOf([main])} />
                    </>
                  }
                  open={isOpen(main.name)}
                  onOpenChange={(o) => toggle(main.name, o)}
                >
                  {main.children.map((sub) => (
                    <TreeFolder
                      key={sub.name}
                      level={1}
                      label={
                        <EnglishTooltip name={sub.name} nameEn={sub.nameEn} />
                      }
                      labelAction={<CopyNameButton name={sub.name} />}
                      description={
                        <Trail
                          items={[
                            ...categoryTrailOf(
                              main,
                              { ...sub, isAll: false },
                              language
                            ).map((item) => item.name),
                            "[Product name]",
                          ]}
                        />
                      }
                      meta={
                        <>
                          <CollectionLink collection={sub.collection} />
                          <Count n={sub.products.length} />
                        </>
                      }
                      open={isOpen(subId(main, sub))}
                      onOpenChange={(o) => toggle(subId(main, sub), o)}
                    >
                      {sub.products.map((p) => (
                        <ProductFile key={p.handle} product={p} level={2} />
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
