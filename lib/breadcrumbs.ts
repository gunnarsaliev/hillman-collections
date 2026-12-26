import type {
  BreadcrumbSummary,
  CategorySummary,
  StoreLanguage,
  StoreSummary,
  SubcategorySummary,
} from "@/lib/categories"

const HOME: Record<StoreLanguage, string> = {
  en: "Home",
  de: "Startseite",
  fr: "Accueil",
  ro: "Acasă",
  bg: "Начало",
}

/** The trail of a breadcrumb, e.g. Home, Hunting Clothing, Hunting Jackets. */
export const trailOf = (
  breadcrumb: BreadcrumbSummary,
  parent: BreadcrumbSummary | null,
  language: StoreLanguage
) => [HOME[language], ...(parent ? [parent.name] : []), breadcrumb.name]

/** A level of a trail, with its English name for a tooltip. */
export type TrailItem = { name: string; nameEn: string }

type Category = Pick<CategorySummary, "name" | "nameEn">
type Subcategory = Pick<SubcategorySummary, "name" | "nameEn" | "isAll">

/**
 * The 2-level trail of the menu taxonomy: Home › main category › sub-category.
 * An "All …" sub-category is not a level of its own, so the trail ends at its main category.
 */
export const categoryTrailOf = (
  main: Category,
  sub: Subcategory | null,
  language: StoreLanguage
): TrailItem[] => [
  { name: HOME[language], nameEn: "Home" },
  { name: main.name, nameEn: main.nameEn },
  ...(sub && !sub.isAll ? [{ name: sub.name, nameEn: sub.nameEn }] : []),
]

/**
 * The category trail of every collection, by its `docId`. It follows the category the
 * collection belongs to, not the "All …" entries that repeat it.
 */
export function categoryTrailsByCollection(stores: StoreSummary[]) {
  const trails = new Map<number, TrailItem[]>()
  for (const store of stores) {
    const trailByCategory = new Map<number, TrailItem[]>()
    for (const main of store.categories)
      for (const sub of main.subcategories)
        trailByCategory.set(
          sub.docId,
          categoryTrailOf(main, sub, store.language)
        )
    for (const main of store.categories)
      for (const sub of main.subcategories)
        for (const c of sub.collections) {
          const trail = trailByCategory.get(c.categoryId)
          if (trail) trails.set(c.docId, trail)
        }
  }
  return trails
}

/** The trail of every collection with a place in the breadcrumbs, by its `docId`. */
export function trailsByCollection(stores: StoreSummary[]) {
  const trails = new Map<number, string[]>()
  const add = (
    b: BreadcrumbSummary,
    parent: BreadcrumbSummary | null,
    language: StoreLanguage
  ) => {
    const trail = trailOf(b, parent, language)
    if (b.collection) trails.set(b.collection.docId, trail)
    b.placed.forEach((c) => trails.set(c.docId, trail))
    b.children.forEach((child) => add(child, b, language))
  }
  for (const store of stores) {
    store.breadcrumbs.forEach((b) => add(b, null, store.language))
    store.underHome.forEach((c) => trails.set(c.docId, [HOME[store.language]]))
  }
  return trails
}

/** Tree id of a store in the breadcrumbs view; its code is taken by the category tree. */
export const breadcrumbRootId = (store: Pick<StoreSummary, "code">) =>
  `breadcrumbs:${store.code}`

/** Tree ids of the groups of collections in the breadcrumbs view. */
export const placedGroupId = (b: Pick<BreadcrumbSummary, "id">) =>
  `${b.id}:placed`
export const productsGroupId = (b: Pick<BreadcrumbSummary, "id">) =>
  `${b.id}:products`
export const underHomeId = (store: Pick<StoreSummary, "code">) =>
  `${breadcrumbRootId(store)}:home`
export const unplacedId = (store: Pick<StoreSummary, "code">) =>
  `${breadcrumbRootId(store)}:unplaced`
export const unplacedProductsId = (store: Pick<StoreSummary, "code">) =>
  `${breadcrumbRootId(store)}:unplaced-products`

/** Tree ids of the groups of products in the list view. */
export const subProductsId = (sub: Pick<SubcategorySummary, "id">) =>
  `${sub.id}:products`
export const uncategorizedProductsId = (store: Pick<StoreSummary, "code">) =>
  `${store.code}:uncategorized-products`
