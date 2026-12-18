import slugify from "slugify"

import type { StoreLanguage } from "@/lib/categories"

/**
 * A URL slug for a name, written out in Latin letters the way the store's language
 * does it: "Ловно облекло" → "lovno-obleklo", "Jagdhüte & Mützen" → "jagdhuete-und-muetzen".
 */
export const slugOf = (name: string, language: StoreLanguage) =>
  slugify(name, { lower: true, strict: true, locale: language })
