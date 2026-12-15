import "server-only"

import config from "@payload-config"
import { getPayload } from "payload"

import type {
  CategorySummary,
  CollectionSummary,
  StoreSummary,
  SubcategorySummary,
} from "@/lib/categories"

/** Groups items by key, keeping their order. */
function groupBy<T>(items: T[], key: (item: T) => unknown) {
  const groups = new Map<unknown, T[]>()
  for (const item of items) {
    const group = groups.get(key(item))
    if (group) group.push(item)
    else groups.set(key(item), [item])
  }
  return groups
}

/** Builds the store -> main category -> category -> collection tree from Payload. */
export async function getStores(): Promise<{
  stores: StoreSummary[]
  lastUpdated: string | null
}> {
  const payload = await getPayload({ config })
  const all = { pagination: false, depth: 0 } as const

  const [stores, mains, categories, collections] = await Promise.all([
    payload.find({ collection: "stores", sort: "order", ...all }),
    payload.find({
      collection: "main-categories",
      sort: "order",
      joins: false,
      ...all,
    }),
    payload.find({
      collection: "categories",
      sort: "order",
      joins: false,
      ...all,
    }),
    payload.find({
      collection: "shopify-collections",
      select: {
        title: true,
        handle: true,
        productCount: true,
        store: true,
        category: true,
        updatedAt: true,
      },
      ...all,
    }),
  ])

  const mainsByStore = groupBy(mains.docs, (m) => m.store)
  const categoriesByMain = groupBy(categories.docs, (c) => c.mainCategory)
  const collectionsByCategory = groupBy(collections.docs, (c) => c.category)

  const tree = stores.docs.map((store): StoreSummary => {
    const summaries = (mainsByStore.get(store.id) ?? []).map(
      (main): CategorySummary => {
        const subs = (categoriesByMain.get(main.id) ?? []).map(
          (c): SubcategorySummary => ({
            id: `c${c.id}`,
            docId: c.id,
            name: c.name,
            nameEn: c.nameEn ?? "",
            isAll: Boolean(c.isAll),
            collections: (collectionsByCategory.get(c.id) ?? [])
              .map((col): CollectionSummary => ({
                id: String(col.id),
                docId: col.id,
                categoryId: c.id,
                title: col.title,
                handle: col.handle,
                productCount: col.productCount ?? null,
              }))
              .sort((a, b) => a.title.localeCompare(b.title, store.language)),
          })
        )
        const everything = subs.flatMap((s) => s.collections)
        return {
          id: `m${main.id}`,
          docId: main.id,
          name: main.name,
          nameEn: main.nameEn ?? "",
          subcategories: subs.map((s) =>
            s.isAll ? { ...s, collections: everything } : s
          ),
        }
      }
    )
    return {
      docId: store.id,
      code: store.code,
      name: store.name,
      collectionCount: collections.docs.filter((c) => c.store === store.id)
        .length,
      categories: summaries,
    }
  })

  const lastUpdated = [stores, mains, categories, collections]
    .flatMap((result) => result.docs.map((d) => d.updatedAt))
    .reduce<string | null>((max, d) => (max && max > d ? max : d), null)

  return { stores: tree, lastUpdated }
}
