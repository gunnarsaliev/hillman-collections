/** What a product's category is worked out from, as loaded with `depth: 0`. */
type Breadcrumb = {
  id: number
  parent?: number | unknown | null
  collection?: number | unknown | null
}
type Collection = { id: number; category: number | unknown }

/**
 * Returns a function giving the category a product under a breadcrumb belongs to:
 * the category of the collection its breadcrumb links to, or else of the one its
 * parent breadcrumb links to. Null if neither links to a collection.
 */
export function categoryFinder(
  breadcrumbs: Breadcrumb[],
  collections: Collection[]
) {
  const breadcrumbById = new Map(breadcrumbs.map((b) => [b.id, b]))
  const categoryByCollection = new Map(
    collections.map((c) => [c.id, c.category as number])
  )
  const linked = (b: Breadcrumb | undefined) =>
    b?.collection == null
      ? null
      : (categoryByCollection.get(b.collection as number) ?? null)

  return (breadcrumbId: number | null | undefined): number | null => {
    if (breadcrumbId == null) return null
    const breadcrumb = breadcrumbById.get(breadcrumbId)
    return (
      linked(breadcrumb) ??
      linked(breadcrumbById.get(breadcrumb?.parent as number))
    )
  }
}
