import { APIError, type CollectionConfig } from "payload"

const refuse = (message: string) => new APIError(message, 400, undefined, true)

/**
 * Shopify products and the breadcrumb level their product page's trail uses:
 * Home > level 1 > level 2 > product. A product is on one second level only, but it
 * can be listed under several categories.
 */
export const Products: CollectionConfig = {
  slug: "products",
  labels: { singular: "Product", plural: "Products" },
  admin: {
    group: "Catalog",
    useAsTitle: "title",
    defaultColumns: ["title", "handle", "store", "categories", "breadcrumb"],
  },
  defaultSort: "title",
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        // An update may contain only some of the fields.
        const doc = { ...originalDoc, ...data }
        const idOf = (v: unknown) =>
          typeof v === "object" && v !== null ? (v as { id: number }).id : v
        const before = new Set(
          ((originalDoc?.categories ?? []) as unknown[]).map(idOf)
        )
        const added = ((doc.categories ?? []) as unknown[])
          .map(idOf)
          .filter((id) => !before.has(id)) as number[]
        if (added.length > 0) {
          const { docs } = await req.payload.find({
            collection: "categories",
            where: { id: { in: added } },
            pagination: false,
            depth: 1,
            joins: false,
            req,
          })
          for (const category of docs) {
            const main = category.mainCategory
            const store = typeof main === "object" ? main.store : undefined
            if (idOf(store) !== doc.store)
              throw refuse(
                `“${category.name}” is a category of another store.`
              )
          }
        }
        if (!doc.breadcrumb || doc.breadcrumb === originalDoc?.breadcrumb)
          return data
        const breadcrumb = await req.payload.findByID({
          collection: "breadcrumbs",
          id: doc.breadcrumb,
          depth: 0,
          req,
        })
        if (breadcrumb.store !== doc.store)
          throw refuse("Choose a breadcrumb of the same store.")
        if (!breadcrumb.parent)
          throw refuse(
            `“${breadcrumb.name}” is a first level. Place products on a level below it.`
          )
        if (breadcrumb.collectionPagesOnly)
          throw refuse(
            `“${breadcrumb.name}” is only for collection pages, so it can't be in a product's trail.`
          )
        return data
      },
    ],
  },
  indexes: [{ fields: ["store", "handle"], unique: true }],
  fields: [
    { name: "title", type: "text", required: true },
    { name: "handle", type: "text", required: true },
    {
      name: "shopifyId",
      label: "Shopify ID",
      type: "text",
      required: true,
      unique: true,
    },
    { name: "productType", type: "text" },
    {
      name: "store",
      type: "relationship",
      relationTo: "stores",
      required: true,
      // Its breadcrumb belongs to the same store, so it cannot move.
      access: { update: () => false },
    },
    {
      name: "categories",
      type: "relationship",
      relationTo: "categories",
      hasMany: true,
      admin: {
        description:
          "The subcategories it is listed under in the list view. It can be in more than one.",
      },
      // Only categories of the product's own store.
      filterOptions: ({ data }) =>
        data?.store
          ? { "mainCategory.store": { equals: data.store?.id ?? data.store } }
          : true,
    },
    {
      name: "breadcrumb",
      type: "relationship",
      relationTo: "breadcrumbs",
      admin: {
        description:
          "The second breadcrumb level its product page's trail ends with. A product is on one level only.",
      },
      filterOptions: ({ data }) => ({
        parent: { exists: true },
        collectionPagesOnly: { not_equals: true },
        ...(data?.store && {
          store: { equals: data.store?.id ?? data.store },
        }),
      }),
    },
  ],
}
