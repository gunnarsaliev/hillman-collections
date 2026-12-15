import type { CollectionConfig } from "payload"

export const Stores: CollectionConfig = {
  slug: "stores",
  admin: {
    group: "Catalog",
    useAsTitle: "name",
    defaultColumns: ["name", "code", "language"],
  },
  defaultSort: "order",
  fields: [
    { name: "name", type: "text", required: true },
    {
      name: "code",
      type: "select",
      required: true,
      unique: true,
      options: ["USA", "UK", "INTL", "DE", "FR", "RO", "BG"],
    },
    {
      name: "language",
      type: "select",
      required: true,
      options: [
        { label: "English", value: "en" },
        { label: "Deutsch", value: "de" },
        { label: "Français", value: "fr" },
        { label: "Română", value: "ro" },
        { label: "Български", value: "bg" },
      ],
      admin: { description: "The language its category names are written in." },
    },
    { name: "order", type: "number", required: true, defaultValue: 0 },
  ],
}
