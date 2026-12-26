import "server-only"

import config from "@payload-config"
import { getPayload } from "payload"

import type {
  BreadcrumbCollection,
  BreadcrumbSummary,
  CategorySummary,
  CollectionSummary,
  ProductSummary,
  StoreSummary,
  SubcategorySummary,
} from "@/lib/categories"

const idOf = (v: number | { id: number }) => (typeof v === "object" ? v.id : v)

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

  const [stores, mains, categories, collections, breadcrumbs, products] =
    await Promise.all([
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
          status: true,
          breadcrumb: true,
          underHome: true,
          store: true,
          category: true,
          updatedAt: true,
        },
        ...all,
      }),
      payload.find({ collection: "breadcrumbs", sort: "order", ...all }),
      payload.find({
        collection: "products",
        sort: "title",
        select: {
          title: true,
          handle: true,
          store: true,
          breadcrumb: true,
          categories: true,
          updatedAt: true,
        },
        ...all,
      }),
    ])

  const mainsByStore = groupBy(mains.docs, (m) => m.store)
  const categoriesByMain = groupBy(categories.docs, (c) => c.mainCategory)
  const collectionsByCategory = groupBy(collections.docs, (c) => c.category)

  const breadcrumbsByParent = groupBy(breadcrumbs.docs, (b) => b.parent ?? null)
  const collectionById = new Map(collections.docs.map((c) => [c.id, c]))

  const linkedIds = new Set(breadcrumbs.docs.map((b) => b.collection))
  const toBreadcrumbCollection = (
    c: (typeof collections.docs)[number]
  ): BreadcrumbCollection => ({
    docId: c.id,
    title: c.title,
    handle: c.handle,
    inactive: c.status === "inactive",
  })
  // A link from a breadcrumb counts before a collection's own placement.
  const unlinked = collections.docs
    .filter((c) => !linkedIds.has(c.id))
    .sort((a, b) => a.title.localeCompare(b.title))
  const placedByBreadcrumb = groupBy(unlinked, (c) => c.breadcrumb ?? null)

  const productsByBreadcrumb = groupBy(
    products.docs,
    (p) => p.breadcrumb ?? null
  )
  // A product is listed under each of its categories.
  const productsByCategory = groupBy(
    products.docs.flatMap((p) =>
      p.categories?.length
        ? p.categories.map((category) => ({ ...p, category: idOf(category) }))
        : [{ ...p, category: null as number | null }]
    ),
    (p) => p.category
  )
  const toProduct = (p: (typeof products.docs)[number]): ProductSummary => ({
    docId: p.id,
    title: p.title,
    handle: p.handle,
  })

  const breadcrumbsUnder = (
    parent: number | null,
    store: number
  ): BreadcrumbSummary[] =>
    (breadcrumbsByParent.get(parent) ?? [])
      .filter((b) => b.store === store)
      .map((b) => {
        const linked = collectionById.get(b.collection as number)
        return {
          id: `b${b.id}`,
          docId: b.id,
          name: b.name,
          nameEn: b.nameEn ?? "",
          collection: linked ? toBreadcrumbCollection(linked) : null,
          placed: (placedByBreadcrumb.get(b.id) ?? []).map(
            toBreadcrumbCollection
          ),
          collectionPagesOnly: Boolean(b.collectionPagesOnly),
          products: (productsByBreadcrumb.get(b.id) ?? []).map(toProduct),
          children: breadcrumbsUnder(b.id, store),
        }
      })

  /** What is not under a breadcrumb. */
  const restOf = (store: number) => {
    const rest = (placedByBreadcrumb.get(null) ?? []).filter(
      (c) => c.store === store
    )
    const unplaced = rest.filter((c) => !c.underHome && c.status !== "inactive")
    const total = collections.docs.filter(
      (c) => c.store === store && c.status !== "inactive"
    ).length
    return {
      underHome: rest.filter((c) => c.underHome).map(toBreadcrumbCollection),
      unplacedProducts: (productsByBreadcrumb.get(null) ?? [])
        .filter((p) => p.store === store)
        .map(toProduct),
      uncategorizedProducts: (productsByCategory.get(null) ?? [])
        .filter((p) => p.store === store)
        .map(toProduct),
      unplaced: unplaced.map(toBreadcrumbCollection),
      coverage: { placed: total - unplaced.length, total },
    }
  }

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
                inactive: col.status === "inactive",
                breadcrumbId: (col.breadcrumb as number | null) ?? null,
                underHome: Boolean(col.underHome),
              }))
              .sort((a, b) => a.title.localeCompare(b.title, store.language)),
            products: (productsByCategory.get(c.id) ?? [])
              .map(toProduct)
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
      language: store.language,
      name: store.name,
      collectionCount: collections.docs.filter((c) => c.store === store.id)
        .length,
      categories: summaries,
      breadcrumbs: breadcrumbsUnder(null, store.id),
      ...restOf(store.id),
    }
  })

  const lastUpdated = [
    stores,
    mains,
    categories,
    collections,
    breadcrumbs,
    products,
  ]
    .flatMap((result) => result.docs.map((d) => d.updatedAt))
    .reduce<string | null>((max, d) => (max && max > d ? max : d), null)

  return { stores: tree, lastUpdated }
}
