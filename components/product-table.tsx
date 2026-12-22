"use client"

import { Warning } from "@/components/breadcrumb-tree"
import { CopyNameButton } from "@/components/copy-button"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import type { ProductSummary, StoreCode, StoreSummary } from "@/lib/categories"

type Category = { name: string; nameEn: string }

export type ProductRow = {
  product: ProductSummary
  store: StoreCode
  /** Null if the product has no category. */
  main: Category | null
  sub: Category | null
}

/** Every product of the stores, in menu order, then the ones without a category. */
export function productRows(stores: StoreSummary[]): ProductRow[] {
  return stores.flatMap((store) => [
    ...store.categories.flatMap((main) =>
      main.subcategories.flatMap((sub) =>
        sub.products.map((product) => ({
          product,
          store: store.code,
          main,
          sub,
        }))
      )
    ),
    ...store.uncategorizedProducts.map((product) => ({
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
            <th className={th}>Main category</th>
            <th className={th}>Subcategory</th>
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
              {main && sub ? (
                <>
                  <td className="px-3 py-1.5 align-top">
                    <span className="flex items-center gap-1">
                      <EnglishTooltip name={main.name} nameEn={main.nameEn} />
                      <CopyNameButton name={main.name} />
                    </span>
                  </td>
                  <td className="px-3 py-1.5 align-top">
                    <span className="flex items-center gap-1">
                      <EnglishTooltip name={sub.name} nameEn={sub.nameEn} />
                      <CopyNameButton name={sub.name} />
                    </span>
                  </td>
                </>
              ) : (
                <td colSpan={2} className="px-3 py-1.5 align-top">
                  <Warning>No category</Warning>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
