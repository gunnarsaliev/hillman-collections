import type { CollectionConfig } from "payload"

/** People who can sign in to the admin panel. */
export const Users: CollectionConfig = {
  slug: "users",
  auth: true,
  admin: { useAsTitle: "email" },
  fields: [],
}
