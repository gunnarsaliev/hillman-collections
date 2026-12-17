import { APIError, type CollectionConfig } from "payload"

const refuse = (message: string) => new APIError(message, 400, undefined, true)

export const ShopifyCollections: CollectionConfig = {
  slug: "shopify-collections",
  labels: { singular: "Collection", plural: "Collections" },
  admin: {
    group: "Catalog",
    useAsTitle: "title",
    defaultColumns: ["title", "store", "category", "handle", "status"],
    listSearchableFields: ["title", "handle"],
  },
  defaultSort: "title",
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        // An update may contain only some of the fields.
        const doc = { ...originalDoc, ...data }
        if (doc.breadcrumb && doc.underHome)
          throw refuse(
            "Place a collection under a breadcrumb or directly under Home, not both."
          )

        const placed =
          (doc.breadcrumb && doc.breadcrumb !== originalDoc?.breadcrumb) ||
          (doc.underHome && !originalDoc?.underHome)
        if (!placed) return data

        if (doc.breadcrumb) {
          const breadcrumb = await req.payload.findByID({
            collection: "breadcrumbs",
            id: doc.breadcrumb,
            depth: 0,
            req,
          })
          if (breadcrumb.store !== doc.store)
            throw refuse("Choose a breadcrumb of the same store.")
        }
        if (originalDoc) {
          const { docs } = await req.payload.find({
            collection: "breadcrumbs",
            where: { collection: { equals: originalDoc.id } },
            limit: 1,
            depth: 0,
            req,
          })
          if (docs[0])
            throw refuse(
              `The breadcrumb “${docs[0].name}” links to this collection, so it already has its place.`
            )
        }
        return data
      },
    ],
  },
  indexes: [{ fields: ["store", "handle"], unique: true }],
  fields: [
    { name: "title", type: "text", required: true },
    { name: "handle", type: "text", required: true },
    {
      name: "store",
      type: "relationship",
      relationTo: "stores",
      required: true,
    },
    {
      name: "category",
      type: "relationship",
      relationTo: "categories",
      required: true,
      // Only categories of the collection's own store.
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
          "The breadcrumb this collection page is shown under. Leave empty if a breadcrumb links to the collection itself.",
      },
      filterOptions: ({ data }) =>
        data?.store
          ? { store: { equals: data.store?.id ?? data.store } }
          : true,
    },
    {
      name: "underHome",
      label: "Directly under Home",
      type: "checkbox",
      defaultValue: false,
      admin: {
        description:
          "For pages that fit no breadcrumb, such as best sellers or sales.",
      },
    },
    { name: "description", type: "textarea" },
    {
      name: "status",
      label: "Online Store status",
      type: "select",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      admin: {
        position: "sidebar",
        description: "As in Shopify. Empty means not known yet.",
      },
    },
    {
      name: "shopifyId",
      label: "Shopify ID",
      type: "text",
      unique: true,
      admin: {
        position: "sidebar",
        description: "e.g. gid://shopify/Collection/123",
      },
    },
    {
      name: "productCount",
      type: "number",
      min: 0,
      admin: { position: "sidebar" },
    },
    {
      name: "shopifyUpdatedAt",
      label: "Updated in Shopify",
      type: "date",
      admin: { position: "sidebar" },
    },
  ],
}
