/**
 * Loads data/products/<store code>.json into Payload. Run with: pnpm cms:import-products
 *
 * Each product is placed under the breadcrumb named in "Breadcrumb", so run
 * `pnpm cms:import-breadcrumbs` first. Its category is the one of its breadcrumb's
 * collection (see lib/product-category.ts). Products that are already in Payload (by Shopify
 * ID) are skipped, so it never overwrites edits.
 */
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

import config from "@payload-config"
import {
  commitTransaction,
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
} from "payload"

import type { StoreCode } from "../lib/categories"
import { categoryFinder } from "../lib/product-category"

type Row = {
  "Product ID": string
  Title: string
  Handle: string
  "Product Type": string
  /** The name of a breadcrumb of the store. */
  Breadcrumb: string
}

const dir = path.resolve("data/products")
const payload = await getPayload({ config })
console.log(`Importing into ${new URL(process.env.DATABASE_URL!).host} …`)

for (const file of (await readdir(dir)).filter((f) => f.endsWith(".json"))) {
  const code = path.basename(file, ".json") as StoreCode
  const rows: Row[] = JSON.parse(await readFile(path.join(dir, file), "utf8"))
  const { docs: stores } = await payload.find({
    collection: "stores",
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
  })
  const store = stores[0]
  if (!store) throw new Error(`Store ${code} is not in Payload.`)

  const [{ docs: breadcrumbs }, { docs: existing }, { docs: collections }] =
    await Promise.all([
      payload.find({
        collection: "breadcrumbs",
        where: { store: { equals: store.id } },
        pagination: false,
        depth: 0,
      }),
      payload.find({
        collection: "products",
        where: { store: { equals: store.id } },
        select: { shopifyId: true },
        pagination: false,
        depth: 0,
      }),
      payload.find({
        collection: "shopify-collections",
        where: { store: { equals: store.id } },
        select: { category: true },
        pagination: false,
        depth: 0,
      }),
    ])
  const categoryOf = categoryFinder(breadcrumbs, collections)
  const breadcrumbByName = new Map(breadcrumbs.map((b) => [b.name, b.id]))
  const known = new Set(existing.map((p) => p.shopifyId))
  const rowsToAdd = rows.filter((row) => !known.has(row["Product ID"]))

  const req = await createLocalReq({}, payload)
  try {
    await initTransaction(req)
    for (const row of rowsToAdd) {
      const breadcrumb = breadcrumbByName.get(row.Breadcrumb)
      if (breadcrumb === undefined)
        throw new Error(
          `${file}: ${store.name} has no breadcrumb “${row.Breadcrumb}” (for ${row.Title}).`
        )
      await payload.create({
        collection: "products",
        data: {
          title: row.Title,
          handle: row.Handle,
          shopifyId: row["Product ID"],
          productType: row["Product Type"] || undefined,
          store: store.id,
          breadcrumb,
          categories: [categoryOf(breadcrumb)].filter((c) => c !== null),
        },
        depth: 0,
        req,
      })
    }
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
  console.log(
    `${store.name}: added ${rowsToAdd.length} products, ${rows.length - rowsToAdd.length} were already there`
  )
}
process.exit(0)
