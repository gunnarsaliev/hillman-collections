export type StoreCode = "USA" | "UK" | "INTL" | "DE" | "FR" | "RO" | "BG"

export type StoreLanguage = "en" | "de" | "fr" | "ro" | "bg"

/** `id` identifies the item in the tree, `docId` is the record in Payload. */
export type CollectionSummary = {
  id: string
  docId: number
  /** The category it belongs to; "All …" entries also list those of other categories. */
  categoryId: number
  title: string
  handle: string
  productCount: number | null
  /** Not shown in the Online Store. False if its status is not known. */
  inactive: boolean
  /** The breadcrumb its page is placed under. */
  breadcrumbId: number | null
  underHome: boolean
}

export type SubcategorySummary = {
  id: string
  docId: number
  /** Name in the store's language. */
  name: string
  nameEn: string
  /** True for the "All …" entry, which repeats every collection of its main category. */
  isAll: boolean
  collections: CollectionSummary[]
  /** Products listed under it. "All …" entries don't repeat those of other categories. */
  products: ProductSummary[]
}

export type CategorySummary = {
  id: string
  docId: number
  /** Name in the store's language. */
  name: string
  nameEn: string
  subcategories: SubcategorySummary[]
}

/** A collection in the breadcrumbs view. */
export type BreadcrumbCollection = Pick<
  CollectionSummary,
  "docId" | "title" | "handle" | "inactive"
>

/** A Shopify product, under the breadcrumb level its trail ends with. */
export type ProductSummary = { docId: number; title: string; handle: string }

/** A level of a breadcrumb trail. Only the first level has children. */
export type BreadcrumbSummary = {
  id: string
  docId: number
  /** Name in the store's language. */
  name: string
  nameEn: string
  /** What it links to, or null if that collection doesn't exist yet. */
  collection: BreadcrumbCollection | null
  /** Other collection pages shown under it. They are not levels. */
  placed: BreadcrumbCollection[]
  /** Never part of the trail of a product. */
  collectionPagesOnly: boolean
  /** Products whose trail ends here. */
  products: ProductSummary[]
  children: BreadcrumbSummary[]
}

export type StoreSummary = {
  docId: number
  code: StoreCode
  name: string
  language: StoreLanguage
  collectionCount: number
  categories: CategorySummary[]
  breadcrumbs: BreadcrumbSummary[]
  /** Collections placed directly under Home. */
  underHome: BreadcrumbCollection[]
  /** Collections without a place in the breadcrumbs, except inactive ones. */
  unplaced: BreadcrumbCollection[]
  /** Products without a breadcrumb, e.g. because theirs was deleted. */
  unplacedProducts: ProductSummary[]
  /** Products without a category. */
  uncategorizedProducts: ProductSummary[]
  /** How many collections are not inactive, and how many of those have a place. */
  coverage: { placed: number; total: number }
}
