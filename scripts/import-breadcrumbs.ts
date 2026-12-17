/**
 * Loads data/breadcrumbs.json into Payload. Run with: pnpm cms:import-breadcrumbs
 *
 * Only fills stores that have no breadcrumbs yet, so it never overwrites edits. Run
 * `pnpm cms:import` first: the collections that breadcrumbs link to must be there.
 * A `handle` of null means the collection doesn't exist in Shopify yet.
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

import type { StoreCode } from "../lib/categories"

type SeedBreadcrumb = {
  name: string
  /** Leave out in English stores, where it is the same as `name`. */
  nameEn?: string
  handle: string | null
  /** Handles of other collection pages shown under it. */
  collections?: string[]
  collectionPagesOnly?: boolean
  children?: SeedBreadcrumb[]
}
type Seed = {
  stores: {
    code: StoreCode
    breadcrumbs: SeedBreadcrumb[]
    /** Handles of collection pages directly under Home. */
    underHome?: string[]
  }[]
}

const seed: Seed = JSON.parse(
  await readFile(path.resolve("data/breadcrumbs.json"), "utf8")
)
const payload = await getPayload({ config })
console.log(`Importing into ${new URL(process.env.DATABASE_URL!).host} …`)

for (const { code, breadcrumbs, underHome = [] } of seed.stores) {
  const { docs } = await payload.find({
    collection: "stores",
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
  })
  const store = docs[0]
  if (!store) throw new Error(`Store ${code} is not in Payload.`)

  const { totalDocs } = await payload.count({
    collection: "breadcrumbs",
    where: { store: { equals: store.id } },
  })
  if (totalDocs > 0) {
    console.log(`${store.name}: already has breadcrumbs, skipped`)
    continue
  }

  // One transaction per store, so its trails are either complete or not there at all.
  const req = await createLocalReq({}, payload)
  let count = 0
  let placed = 0
  const findCollection = async (handle: string) => {
    const { docs } = await payload.find({
      collection: "shopify-collections",
      where: { store: { equals: store.id }, handle: { equals: handle } },
      limit: 1,
      depth: 0,
      req,
    })
    if (!docs[0]) throw new Error(`${code} has no collection “${handle}”.`)
    return docs[0].id
  }
  const place = async (
    handles: string[],
    data: { breadcrumb: number } | { underHome: true }
  ) => {
    for (const handle of handles) {
      await payload.update({
        collection: "shopify-collections",
        id: await findCollection(handle),
        data,
        depth: 0,
        req,
      })
      placed++
    }
  }
  const add = async (items: SeedBreadcrumb[], parent: number | null) => {
    for (const [order, item] of items.entries()) {
      const { name, nameEn, handle, children } = item
      const collection = handle ? await findCollection(handle) : null
      const { id } = await payload.create({
        collection: "breadcrumbs",
        data: {
          name,
          nameEn: nameEn ?? (store.language === "en" ? name : ""),
          store: store.id,
          parent,
          collection,
          collectionPagesOnly: item.collectionPagesOnly ?? false,
          order,
        },
        depth: 0,
        req,
      })
      count++
      await place(item.collections ?? [], { breadcrumb: id })
      if (children) await add(children, id)
    }
  }
  try {
    await initTransaction(req)
    await add(breadcrumbs, null)
    await place(underHome, { underHome: true })
    await commitTransaction(req)
    console.log(
      `${store.name}: added ${count} breadcrumbs and placed ${placed} collections`
    )
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}
process.exit(0)
