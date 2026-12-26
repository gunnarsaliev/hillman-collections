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
        "Shopify collections of all Hillman stores. Each belongs to one store and one category; change `category` to move it. `status` tells whether it is active in the Online Store; empty means not known. `breadcrumb` is the breadcrumb its page is shown under, or `underHome` if it fits none; leave both empty if a breadcrumb links to it.",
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
    breadcrumbs: {
      enabled: { find: true, create: true, update: true },
      description:
        "Breadcrumb trails of each store, at most two levels (`parent`). Products are only placed on the second level. Separate from the categories. `collection` is the Shopify collection a level links to; empty means that collection doesn't exist yet. Other collections are placed under a breadcrumb with their own `breadcrumb` field. `collectionPagesOnly` means it is never part of a product's trail. Never use sale, seasonal or camo-pattern collections.",
    },
    products: {
      enabled: { find: true, create: true, update: true },
      description:
        "Shopify products of each store. `breadcrumb` is the second breadcrumb level (one with a `parent`) their product page's trail ends with; a product is on one level only, never on a first level or one with `collectionPagesOnly`. `categories` are the categories (of the same store) it is listed under in the list view; a product can be in several, usually not in an `isAll` category.",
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
