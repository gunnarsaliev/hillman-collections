import { mcpPlugin } from "@payloadcms/plugin-mcp"

/**
 * MCP server at /api/mcp, so AI tools can work with the catalog.
 *
 * This lists what a key *may* be allowed to do. Each key is created in the admin
 * (MCP > API Keys), where every permission has to be switched on. Deleting and
 * user accounts are left out on purpose.
 */
export const mcp = mcpPlugin({
  collections: {
    "shopify-collections": {
      enabled: { find: true, create: true, update: true },
      description:
        "Shopify collections of all Hillman stores. Each belongs to one store and one category; change `category` to move it.",
    },
    categories: {
      enabled: { find: true, create: true, update: true },
      description:
        "Categories inside a main category of one store. `name` is in the store's language, `nameEn` is the English name. An `isAll` category shows everything in its main category.",
    },
    "main-categories": {
      enabled: { find: true, create: true, update: true },
      description:
        "Top-level categories. Each belongs to one store. `name` is in the store's language, `nameEn` is the English name.",
    },
    stores: {
      enabled: { find: true, update: true },
      description:
        "Hillman stores. `language` is the language its category names are written in.",
    },
  },
  mcp: {
    serverOptions: {
      serverInfo: { name: "Hillman Categories", version: "1.0.0" },
    },
  },
})
