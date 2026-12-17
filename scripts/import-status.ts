/**
 * Marks collections as active or inactive. Run with: pnpm cms:import-status
 *
 * Reads data/status/<store code>.json, one Shopify export per store, and matches by
 * Shopify ID. Changes nothing but the status, so it can be run again with a newer
 * export. Collections that are not in Payload are listed, not added.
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

type Row = {
  "Collection title": string
  "Collection ID": string
  "Online Store status": "Active" | "Inactive"
}

const STATUS = { Active: "active", Inactive: "inactive" } as const

const dir = path.resolve("data/status")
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

  const { docs } = await payload.find({
    collection: "shopify-collections",
    where: { store: { equals: store.id } },
    select: { shopifyId: true, status: true },
    pagination: false,
    depth: 0,
  })
  const byShopifyId = new Map(docs.map((d) => [d.shopifyId, d]))

  const missing: string[] = []
  const changes = { active: [] as number[], inactive: [] as number[] }
  for (const row of rows) {
    const status = STATUS[row["Online Store status"]]
    if (!status)
      throw new Error(`${file}: unknown status for ${row["Collection ID"]}.`)
    const doc = byShopifyId.get(row["Collection ID"])
    if (!doc) missing.push(row["Collection title"])
    else if (doc.status !== status) changes[status].push(doc.id)
  }

  const req = await createLocalReq({}, payload)
  try {
    await initTransaction(req)
    for (const status of ["active", "inactive"] as const) {
      if (changes[status].length === 0) continue
      const { errors } = await payload.update({
        collection: "shopify-collections",
        where: { id: { in: changes[status] } },
        data: { status },
        depth: 0,
        req,
      })
      if (errors.length > 0) throw new Error(errors[0].message)
    }
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
  console.log(
    `${store.name}: ${changes.active.length} set to active, ${changes.inactive.length} to inactive`
  )
  if (missing.length > 0) console.log(`  Not in Payload: ${missing.join(", ")}`)
}
process.exit(0)
