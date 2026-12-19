import { APIError, type CollectionConfig } from "payload"

const refuse = (message: string) => new APIError(message, 400, undefined, true)

/**
 * Shopify products and the breadcrumb level their product page's trail uses:
 * Home > level 1 > level 2 > product.
 */
export const Products: CollectionConfig = {
  slug: "products",
  labels: { singular: "Product", plural: "Products" },
  admin: {
    group: "Catalog",
    useAsTitle: "title",
    defaultColumns: ["title", "handle", "store", "breadcrumb"],
  },
  defaultSort: "title",
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        // An update may contain only some of the fields.
        const doc = { ...originalDoc, ...data }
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
      name: "breadcrumb",
      type: "relationship",
      relationTo: "breadcrumbs",
      admin: {
        description:
          "The breadcrumb level its product page's trail ends with. Usually the most specific one.",
      },
      filterOptions: ({ data }) => ({
        collectionPagesOnly: { not_equals: true },
        ...(data?.store && {
          store: { equals: data.store?.id ?? data.store },
        }),
      }),
    },
  ],
}
