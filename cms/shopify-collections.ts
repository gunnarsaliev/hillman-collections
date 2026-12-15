import type { CollectionConfig } from "payload"

export const ShopifyCollections: CollectionConfig = {
  slug: "shopify-collections",
  labels: { singular: "Collection", plural: "Collections" },
  admin: {
    group: "Catalog",
    useAsTitle: "title",
    defaultColumns: ["title", "store", "category", "handle"],
    listSearchableFields: ["title", "handle"],
  },
  defaultSort: "title",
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
    { name: "description", type: "textarea" },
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
