import { APIError, type CollectionConfig } from "payload"

const refuse = (message: string) => new APIError(message, 400, undefined, true)

/**
 * The breadcrumb trails of each store: Home > level 1 > level 2 > product.
 * Separate from the categories, which mirror the shop menu.
 *
 * A breadcrumb links to one collection. Other collection pages can be placed under it
 * with their own `breadcrumb` field; they are not levels.
 */
export const Breadcrumbs: CollectionConfig = {
  slug: "breadcrumbs",
  labels: { singular: "Breadcrumb", plural: "Breadcrumbs" },
  admin: {
    group: "Catalog",
    useAsTitle: "name",
    defaultColumns: ["name", "store", "parent", "collection", "order"],
  },
  defaultSort: "order",
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        // An update may contain only some of the fields.
        const doc = { ...originalDoc, ...data }
        const id: number | undefined = originalDoc?.id

        if (doc.parent) {
          if (doc.parent === id)
            throw refuse("A breadcrumb can't be placed under itself.")
          const parent = await req.payload.findByID({
            collection: "breadcrumbs",
            id: doc.parent,
            depth: 0,
            req,
          })
          if (parent.store !== doc.store)
            throw refuse("Choose a parent of the same store.")
          if (parent.parent)
            throw refuse("Breadcrumbs can have at most two levels.")
          if (id !== undefined) {
            const { totalDocs } = await req.payload.count({
              collection: "breadcrumbs",
              where: { parent: { equals: id } },
              req,
            })
            if (totalDocs > 0)
              throw refuse(
                "This breadcrumb has others below it, so it must stay at the top level."
              )
          }
        }

        if (doc.collection) {
          const collection = await req.payload.findByID({
            collection: "shopify-collections",
            id: doc.collection,
            depth: 0,
            req,
          })
          if (collection.store !== doc.store)
            throw refuse("Choose a collection of the same store.")
          const { docs } = await req.payload.find({
            collection: "breadcrumbs",
            where: {
              collection: { equals: doc.collection },
              ...(id !== undefined && { id: { not_equals: id } }),
            },
            limit: 1,
            depth: 0,
            req,
          })
          if (docs[0])
            throw refuse(
              `This collection is already used by the breadcrumb “${docs[0].name}”.`
            )
        }
        return data
      },
    ],
    // Deleting a breadcrumb also deletes the ones below it.
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.db.deleteMany({
          collection: "breadcrumbs",
          where: { parent: { equals: id } },
          req,
        })
      },
    ],
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      admin: {
        description:
          "In the language of the store. Use a descriptive name such as “Hunting Jackets”.",
      },
    },
    { name: "nameEn", label: "English name", type: "text" },
    {
      name: "store",
      type: "relationship",
      relationTo: "stores",
      required: true,
      // Its parent and collection belong to the same store, so it cannot move.
      access: { update: () => false },
    },
    {
      name: "parent",
      type: "relationship",
      relationTo: "breadcrumbs",
      admin: { description: "Leave empty for the first level after Home." },
      filterOptions: ({ data, id }) => ({
        parent: { exists: false },
        ...(data?.store && {
          store: { equals: data.store?.id ?? data.store },
        }),
        ...(id && { id: { not_equals: id } }),
      }),
    },
    {
      name: "collection",
      type: "relationship",
      relationTo: "shopify-collections",
      // A collection has one trail.
      unique: true,
      admin: {
        description:
          "The collection it links to. Leave empty if it doesn't exist in Shopify yet. Don't use seasonal or sale collections.",
      },
      filterOptions: ({ data }) =>
        data?.store
          ? { store: { equals: data.store?.id ?? data.store } }
          : true,
    },
    {
      name: "collectionPagesOnly",
      label: "Only for collection pages",
      type: "checkbox",
      defaultValue: false,
      admin: {
        description:
          "Never used in the trail of a product, e.g. because its pages mix product types.",
      },
    },
    { name: "order", type: "number", required: true, defaultValue: 0 },
  ],
}
