/**
 * Gives each product without a category the one of its breadcrumb's collection (or of
 * its parent breadcrumb's collection). Run with: pnpm cms:categorize-products
 *
 * Products that already have one or more categories are skipped, so it never
 * overwrites edits.
 */
import config from "@payload-config"
import {
  commitTransaction,
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
} from "payload"

import { categoryFinder } from "../lib/product-category"

const payload = await getPayload({ config })
console.log(`Categorizing in ${new URL(process.env.DATABASE_URL!).host} …`)

const all = { pagination: false, depth: 0 } as const
const [
  { docs: stores },
  { docs: breadcrumbs },
  { docs: collections },
  { docs: allProducts },
] = await Promise.all([
  payload.find({ collection: "stores", sort: "order", ...all }),
  payload.find({ collection: "breadcrumbs", ...all }),
  payload.find({
    collection: "shopify-collections",
    select: { category: true },
    ...all,
  }),
  payload.find({
    collection: "products",
    select: { title: true, store: true, breadcrumb: true, categories: true },
    sort: "title",
    ...all,
  }),
])
const products = allProducts.filter((p) => !p.categories?.length)
const categoryOf = categoryFinder(breadcrumbs, collections)

if (products.length === 0) {
  console.log("No products without a category, nothing to do.")
  process.exit(0)
}

const req = await createLocalReq({}, payload)
try {
  await initTransaction(req)
  for (const store of stores) {
    const own = products.filter((p) => p.store === store.id)
    if (own.length === 0) continue
    const left: string[] = []
    for (const product of own) {
      const category = categoryOf(product.breadcrumb as number | null)
      if (category === null) {
        left.push(product.title)
        continue
      }
      await payload.update({
        collection: "products",
        id: product.id,
        data: { categories: [category] },
        depth: 0,
        req,
      })
    }
    console.log(
      `${store.name}: categorized ${own.length - left.length} products, ${left.length} left without a category`
    )
    for (const title of left) console.log(`  - ${title}`)
  }
  await commitTransaction(req)
} catch (error) {
  await killTransaction(req)
  throw error
}
process.exit(0)
