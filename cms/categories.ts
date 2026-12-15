import { APIError, type CollectionConfig, type PayloadRequest } from "payload"

const storeOf = async (mainCategory: number, req: PayloadRequest) =>
  (
    await req.payload.findByID({
      collection: "main-categories",
      id: mainCategory,
      depth: 0,
      joins: false,
      select: { store: true },
      req,
    })
  ).store

export const Categories: CollectionConfig = {
  slug: "categories",
  labels: { singular: "Category", plural: "Categories" },
  admin: {
    group: "Catalog",
    useAsTitle: "name",
    defaultColumns: ["name", "nameEn", "mainCategory", "inMenu", "order"],
  },
  defaultSort: "order",
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const from = originalDoc?.mainCategory
        const to = data.mainCategory
        if (
          from &&
          to &&
          from !== to &&
          (await storeOf(from, req)) !== (await storeOf(to, req))
        )
          throw new APIError(
            "A category can only move to a main category of the same store.",
            400,
            undefined,
            true
          )
        return data
      },
    ],
    // Deleting a category also deletes its collections.
    beforeDelete: [
      async ({ id, req }) => {
        const { isAll } = await req.payload.findByID({
          collection: "categories",
          id,
          depth: 0,
          joins: false,
          select: { isAll: true },
          req,
        })
        if (isAll)
          throw new APIError(
            "An “All …” category is deleted together with its main category.",
            400,
            undefined,
            true
          )
        await req.payload.db.deleteMany({
          collection: "shopify-collections",
          where: { category: { equals: id } },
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
      name: "mainCategory",
      type: "relationship",
      relationTo: "main-categories",
      required: true,
    },
    {
      name: "isAll",
      label: "“All …” category",
      type: "checkbox",
      defaultValue: false,
      admin: {
        description:
          "Shows every collection of the main category. Assign collections here only if they fit no specific category.",
      },
    },
    {
      name: "inMenu",
      label: "In the shop menu",
      type: "checkbox",
      defaultValue: false,
    },
    {
      name: "menuHandle",
      type: "text",
      admin: {
        description: "Collection handle the menu item links to.",
        condition: (data) => Boolean(data?.inMenu),
      },
    },
    { name: "order", type: "number", required: true, defaultValue: 0 },
    {
      name: "collections",
      type: "join",
      collection: "shopify-collections",
      on: "category",
    },
  ],
}
