import type { CollectionConfig } from "payload"

export const MainCategories: CollectionConfig = {
  slug: "main-categories",
  labels: { singular: "Main category", plural: "Main categories" },
  admin: {
    group: "Catalog",
    useAsTitle: "name",
    defaultColumns: ["name", "nameEn", "store", "order"],
  },
  defaultSort: "order",
  hooks: {
    // Deleting a main category also deletes its categories and their collections.
    beforeDelete: [
      async ({ id, req }) => {
        const { docs } = await req.payload.find({
          collection: "categories",
          where: { mainCategory: { equals: id } },
          pagination: false,
          depth: 0,
          joins: false,
          select: {},
          req,
        })
        if (docs.length === 0) return
        await req.payload.db.deleteMany({
          collection: "shopify-collections",
          where: { category: { in: docs.map((d) => d.id) } },
          req,
        })
        await req.payload.db.deleteMany({
          collection: "categories",
          where: { mainCategory: { equals: id } },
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
      admin: { description: "In the language of the store." },
    },
    { name: "nameEn", label: "English name", type: "text" },
    {
      name: "store",
      type: "relationship",
      relationTo: "stores",
      required: true,
      // Its categories and collections belong to the same store, so it cannot move.
      access: { update: () => false },
    },
    { name: "order", type: "number", required: true, defaultValue: 0 },
    {
      name: "categories",
      type: "join",
      collection: "categories",
      on: "mainCategory",
      defaultSort: "order",
    },
  ],
}
