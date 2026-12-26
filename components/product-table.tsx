"use client"

import { Warning } from "@/components/breadcrumb-tree"
import { CopyNameButton } from "@/components/copy-button"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import type { ProductSummary, StoreCode, StoreSummary } from "@/lib/categories"

type Level = { name: string; nameEn: string }

export type ProductRow = {
  product: ProductSummary
  store: StoreCode
  /** The breadcrumb levels of its trail; null if it has no breadcrumb. */
  main: Level | null
  /** Null if it has no breadcrumb, or sits on a main level. */
  sub: Level | null
}

/** Every product of the stores, in breadcrumb order, then the ones without a breadcrumb. */
export function productRows(stores: StoreSummary[]): ProductRow[] {
  return stores.flatMap((store) => [
    ...store.breadcrumbs.flatMap((main) => [
      ...main.children.flatMap((sub) =>
        sub.products.map((product) => ({
          product,
          store: store.code,
          main,
          sub,
        }))
      ),
      ...main.products.map((product) => ({
        product,
        store: store.code,
        main,
        sub: null,
      })),
    ]),
    ...store.unplacedProducts.map((product) => ({
      product,
      store: store.code,
      main: null,
      sub: null,
    })),
  ])
}

/** Whether a row matches a lowercase search text. */
export const rowMatches = (row: ProductRow, q: string) =>
  [
    row.product.title,
    row.product.handle,
    row.main?.name,
    row.main?.nameEn,
    row.sub?.name,
    row.sub?.nameEn,
  ].some((text) => text?.toLowerCase().includes(q))

export function ProductTable({
  rows,
  showStore,
}: {
  rows: ProductRow[]
  showStore: boolean
}) {
  const th =
    "sticky top-0 bg-background px-3 py-2 text-left text-xs font-medium text-muted-foreground"
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b">
            {showStore && <th className={th}>Store</th>}
            <th className={th}>Product</th>
            <th className={th}>Breadcrumb main</th>
            <th className={th}>Breadcrumb sub</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ product: p, store, main, sub }) => (
            <tr
              key={p.docId}
              className="border-b last:border-0 hover:bg-muted/50"
            >
              {showStore && (
                <td className="px-3 py-1.5 align-top">
                  <StoreBadge code={store} />
                </td>
              )}
              <td className="max-w-md px-3 py-1.5 align-top">
                <span className="flex min-w-0 flex-col">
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
              </td>
              {main ? (
                <>
                  <td className="px-3 py-1.5 align-top">
                    <LevelCell level={main} />
                  </td>
                  <td className="px-3 py-1.5 align-top">
                    {sub ? (
                      <LevelCell level={sub} />
                    ) : (
                      <Warning>Needs a sub-level</Warning>
                    )}
                  </td>
                </>
              ) : (
                <td colSpan={2} className="px-3 py-1.5 align-top">
                  <Warning>No breadcrumb</Warning>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LevelCell({ level }: { level: Level }) {
  return (
    <span className="flex items-center gap-1">
      <EnglishTooltip name={level.name} nameEn={level.nameEn} />
      <CopyNameButton name={level.name} />
    </span>
  )
}
