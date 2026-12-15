/**
 * Loads data/hillman-categories.json into Payload. Run with: pnpm cms:import
 *
 * Only adds stores that are not in Payload yet, each with all its categories and
 * collections. A store that is already there is left alone, so this never overwrites
 * edits or brings back deleted items. If it is interrupted, just run it again.
 */
import { readFile } from "node:fs/promises"
import path from "node:path"

import config from "@payload-config"
import {
  commitTransaction,
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
} from "payload"

type Seed = {
  stores: {
    code: "USA" | "UK" | "INTL" | "DE" | "FR" | "RO" | "BG"
    name: string
    language: "en" | "de" | "fr" | "ro" | "bg"
    categories: {
      name: string
      nameEn: string
      subcategories: {
        name: string
        nameEn: string
        isAll: boolean
        inMenu: boolean
        menuHandle: string | null
        collections: {
          id: string
          title: string
          handle: string
          description: string | null
          updatedAt: string | null
          productCount: number | null
        }[]
      }[]
    }[]
  }[]
}

const seed: Seed = JSON.parse(
  await readFile(path.resolve("data/hillman-categories.json"), "utf8")
)
const payload = await getPayload({ config })
console.log(`Importing into ${new URL(process.env.DATABASE_URL!).host} …`)

const { docs } = await payload.find({
  collection: "stores",
  pagination: false,
  depth: 0,
})
const existing = new Set(docs.map((d) => d.code))

for (const [order, store] of seed.stores.entries()) {
  if (existing.has(store.code)) {
    console.log(`${store.name}: already there, skipped`)
    continue
  }
  // One transaction per store, so a store is either complete or not there at all.
  const req = await createLocalReq({}, payload)
  try {
    await initTransaction(req)
    const { id: storeId } = await payload.create({
      collection: "stores",
      data: {
        code: store.code,
        name: store.name,
        language: store.language,
        order,
      },
      req,
    })
    let count = 0
    for (const [mainOrder, main] of store.categories.entries()) {
      const { id: mainId } = await payload.create({
        collection: "main-categories",
        data: {
          name: main.name,
          nameEn: main.nameEn,
          store: storeId,
          order: mainOrder,
        },
        req,
      })
      const categoryIds = new Map<(typeof main.subcategories)[number], number>()
      for (const [subOrder, sub] of main.subcategories.entries()) {
        const { name, nameEn, isAll, inMenu, menuHandle } = sub
        const { id } = await payload.create({
          collection: "categories",
          data: {
            name,
            nameEn,
            isAll,
            inMenu,
            menuHandle,
            mainCategory: mainId,
            order: subOrder,
          },
          req,
        })
        categoryIds.set(sub, id)
      }
      // The "All …" entry repeats the others, so handle it last: whatever is still
      // missing by then belongs to no specific category.
      const added = new Set<string>()
      for (const [sub, category] of [...categoryIds].sort(
        ([a], [b]) => Number(a.isAll) - Number(b.isAll)
      )) {
        for (const c of sub.collections) {
          if (added.has(c.id)) continue
          added.add(c.id)
          await payload.create({
            collection: "shopify-collections",
            data: {
              title: c.title,
              handle: c.handle,
              description: c.description,
              shopifyId: c.id,
              shopifyUpdatedAt: c.updatedAt,
              productCount: c.productCount,
              store: storeId,
              category,
            },
            req,
          })
        }
      }
      count += added.size
    }
    await commitTransaction(req)
    console.log(`${store.name}: added with ${count} collections`)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}
process.exit(0)
