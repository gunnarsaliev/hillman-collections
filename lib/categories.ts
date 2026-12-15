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
}

export type CategorySummary = {
  id: string
  docId: number
  /** Name in the store's language. */
  name: string
  nameEn: string
  subcategories: SubcategorySummary[]
}

export type StoreSummary = {
  docId: number
  code: StoreCode
  name: string
  collectionCount: number
  categories: CategorySummary[]
}
