import path from "path"
import { fileURLToPath } from "url"

import { postgresAdapter } from "@payloadcms/db-postgres"
import { buildConfig } from "payload"
import sharp from "sharp"

import { Breadcrumbs } from "./cms/breadcrumbs"
import { Categories } from "./cms/categories"
import { MainCategories } from "./cms/main-categories"
import { Products } from "./cms/products"
import { ShopifyCollections } from "./cms/shopify-collections"
import { mcp } from "./cms/mcp"
import { Stores } from "./cms/stores"
import { Users } from "./cms/users"

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: { baseDir: dirname },
  },
  collections: [
    ShopifyCollections,
    Categories,
    MainCategories,
    Breadcrumbs,
    Products,
    Stores,
    Users,
  ],
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || "" },
    migrationDir: path.resolve(dirname, "migrations"),
    // Tables only change through migrations (`pnpm payload migrate`), never from `pnpm dev`.
    push: false,
  }),
  plugins: [mcp],
  sharp,
})
