"use server"

import config from "@payload-config"
import { refresh } from "next/cache"
import {
  APIError,
  commitTransaction,
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
  type PayloadRequest,
} from "payload"

import type { StoreLanguage } from "@/lib/categories"
import { getEditor } from "@/lib/get-editor"

export type ActionResult = { ok: true } | { ok: false; error: string }

/** A problem the user can fix; its message is shown in the form. */
class InputError extends Error {}

const ALL_PREFIX: Record<StoreLanguage, string> = {
  en: "All",
  de: "Alle",
  fr: "Tous :",
  ro: "Toate:",
  bg: "Всички",
}

// Actions can be called by anyone with any input, so check both on every call.
function text(value: unknown, label: string, required = true) {
  const result = typeof value === "string" ? value.trim() : ""
  if (required && !result) throw new InputError(`${label} is required.`)
  if (result.length > 255) throw new InputError(`${label} is too long.`)
  return result
}

function recordId(value: unknown) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1)
    throw new InputError("Invalid item.")
  return value
}

/** Runs a change for the signed-in user, in one transaction. */
async function change(
  run: (req: PayloadRequest) => Promise<void>
): Promise<ActionResult> {
  const user = await getEditor()
  if (!user)
    return { ok: false, error: "You are signed out. Sign in and try again." }

  const payload = await getPayload({ config })
  const req = await createLocalReq({ user }, payload)
  try {
    await initTransaction(req)
    await run(req)
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    if (error instanceof InputError) return { ok: false, error: error.message }
    if (error instanceof APIError && error.status === 404) {
      refresh()
      return { ok: false, error: "This item no longer exists." }
    }
    if (error instanceof APIError && error.isPublic)
      return { ok: false, error: error.message }
    payload.logger.error({ err: error, msg: "Saving a change failed" })
    return { ok: false, error: "Something went wrong. Nothing was changed." }
  }
  refresh()
  return { ok: true }
}

const asUser = (req: PayloadRequest) =>
  ({ req, user: req.user, overrideAccess: false, depth: 0 }) as const

/** Position after the last category of a main category. */
async function nextCategoryOrder(mainCategory: number, req: PayloadRequest) {
  const { docs } = await req.payload.find({
    collection: "categories",
    where: { mainCategory: { equals: mainCategory } },
    sort: "-order",
    limit: 1,
    joins: false,
    ...asUser(req),
  })
  return (docs[0]?.order ?? -1) + 1
}

export async function saveMainCategory(input: {
  /** Leave out to add a new one to `storeId`. */
  id?: number
  storeId?: number
  name: string
  nameEn: string
}) {
  return change(async (req) => {
    const name = text(input.name, "Name")
    const nameEn = text(input.nameEn, "English name", false)
    if (input.id !== undefined) {
      await req.payload.update({
        collection: "main-categories",
        id: recordId(input.id),
        data: { name, nameEn },
        ...asUser(req),
      })
      return
    }
    const store = await req.payload.findByID({
      collection: "stores",
      id: recordId(input.storeId),
      ...asUser(req),
    })
    const { docs } = await req.payload.find({
      collection: "main-categories",
      where: { store: { equals: store.id } },
      sort: "-order",
      limit: 1,
      joins: false,
      ...asUser(req),
    })
    const main = await req.payload.create({
      collection: "main-categories",
      data: {
        name,
        nameEn,
        store: store.id,
        order: (docs[0]?.order ?? -1) + 1,
      },
      ...asUser(req),
    })
    await req.payload.create({
      collection: "categories",
      data: {
        name: `${ALL_PREFIX[store.language]} ${name}`,
        nameEn: nameEn && `All ${nameEn}`,
        mainCategory: main.id,
        isAll: true,
        order: 0,
      },
      ...asUser(req),
    })
  })
}

export async function saveCategory(input: {
  /** Leave out to add a new one. */
  id?: number
  mainCategoryId: number
  name: string
  nameEn: string
}) {
  return change(async (req) => {
    const name = text(input.name, "Name")
    const nameEn = text(input.nameEn, "English name", false)
    const mainCategory = recordId(input.mainCategoryId)
    if (input.id === undefined) {
      await req.payload.create({
        collection: "categories",
        data: {
          name,
          nameEn,
          mainCategory,
          order: await nextCategoryOrder(mainCategory, req),
        },
        ...asUser(req),
      })
      return
    }
    const current = await req.payload.findByID({
      collection: "categories",
      id: recordId(input.id),
      joins: false,
      ...asUser(req),
    })
    // An "All …" entry always stays with its main category.
    const moves = !current.isAll && current.mainCategory !== mainCategory
    await req.payload.update({
      collection: "categories",
      id: current.id,
      data: {
        name,
        nameEn,
        ...(moves && {
          mainCategory,
          order: await nextCategoryOrder(mainCategory, req),
        }),
      },
      ...asUser(req),
    })
  })
}

export async function saveCollection(input: {
  /** Leave out to add a new one. */
  id?: number
  categoryId: number
  title: string
  handle: string
  /** Its place in the breadcrumbs; leave out to keep it as it is. */
  placement?: { breadcrumbId: number | null; underHome: boolean }
}) {
  return change(async (req) => {
    const title = text(input.title, "Title")
    const handle = text(input.handle, "Handle").replace(/^\/+/, "")
    if (!handle || /[\s/?#]/.test(handle))
      throw new InputError("The handle can't contain spaces, /, ? or #.")

    const category = await req.payload.findByID({
      collection: "categories",
      id: recordId(input.categoryId),
      joins: false,
      ...asUser(req),
      depth: 2,
    })
    const main = category.mainCategory
    const store = typeof main === "object" ? main.store : null
    if (!store || typeof store !== "object")
      throw new InputError("This category has no store.")

    const id = input.id === undefined ? undefined : recordId(input.id)
    if (id !== undefined) {
      const current = await req.payload.findByID({
        collection: "shopify-collections",
        id,
        ...asUser(req),
      })
      if (current.store !== store.id)
        throw new InputError("Choose a category of the same store.")
    }
    const { totalDocs } = await req.payload.count({
      collection: "shopify-collections",
      where: {
        store: { equals: store.id },
        handle: { equals: handle },
        ...(id !== undefined && { id: { not_equals: id } }),
      },
      req,
      overrideAccess: false,
      user: req.user,
    })
    if (totalDocs > 0)
      throw new InputError(
        `The handle “${handle}” already exists in ${store.name}.`
      )

    const { placement } = input
    const data = {
      title,
      handle,
      category: category.id,
      // The rules are in cms/shopify-collections.ts.
      ...(placement && {
        breadcrumb:
          placement.breadcrumbId === null
            ? null
            : recordId(placement.breadcrumbId),
        underHome: placement.underHome === true,
      }),
    }
    if (id === undefined)
      await req.payload.create({
        collection: "shopify-collections",
        data: { ...data, store: store.id },
        ...asUser(req),
      })
    else
      await req.payload.update({
        collection: "shopify-collections",
        id,
        data,
        ...asUser(req),
      })
  })
}

export async function saveBreadcrumb(input: {
  /** Leave out to add a new one to `storeId`. */
  id?: number
  storeId: number
  /** Null for the first level after Home. */
  parentId: number | null
  /** Null if the collection doesn't exist in Shopify yet. */
  collectionId: number | null
  collectionPagesOnly: boolean
  name: string
  nameEn: string
}) {
  return change(async (req) => {
    // The rules for parents and collections are in cms/breadcrumbs.ts.
    const data = {
      name: text(input.name, "Name"),
      nameEn: text(input.nameEn, "English name", false),
      parent: input.parentId === null ? null : recordId(input.parentId),
      collection:
        input.collectionId === null ? null : recordId(input.collectionId),
      collectionPagesOnly: input.collectionPagesOnly === true,
    }
    const current =
      input.id === undefined
        ? null
        : await req.payload.findByID({
            collection: "breadcrumbs",
            id: recordId(input.id),
            ...asUser(req),
          })
    if (current && (current.parent ?? null) === data.parent) {
      await req.payload.update({
        collection: "breadcrumbs",
        id: current.id,
        data,
        ...asUser(req),
      })
      return
    }

    // New or moved: place it after the others on its level.
    const store = current ? (current.store as number) : recordId(input.storeId)
    const { docs } = await req.payload.find({
      collection: "breadcrumbs",
      where: {
        store: { equals: store },
        parent:
          data.parent === null ? { exists: false } : { equals: data.parent },
      },
      sort: "-order",
      limit: 1,
      ...asUser(req),
    })
    const order = (docs[0]?.order ?? -1) + 1
    if (current)
      await req.payload.update({
        collection: "breadcrumbs",
        id: current.id,
        data: { ...data, order },
        ...asUser(req),
      })
    else
      await req.payload.create({
        collection: "breadcrumbs",
        data: { ...data, store, order },
        ...asUser(req),
      })
  })
}

const COLLECTIONS = {
  main: "main-categories",
  category: "categories",
  collection: "shopify-collections",
  breadcrumb: "breadcrumbs",
} as const

/** Also deletes everything inside it; see the `beforeDelete` hooks in `cms/`. */
export async function deleteItem(input: {
  type: keyof typeof COLLECTIONS
  id: number
}) {
  return change(async (req) => {
    if (!Object.hasOwn(COLLECTIONS, input.type))
      throw new InputError("Invalid item.")
    await req.payload.delete({
      collection: COLLECTIONS[input.type],
      id: recordId(input.id),
      ...asUser(req),
    })
  })
}
