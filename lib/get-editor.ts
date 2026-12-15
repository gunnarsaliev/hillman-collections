import "server-only"

import config from "@payload-config"
import { headers } from "next/headers"
import { getPayload } from "payload"

/** The signed-in Payload user, or null. Only signed-in users may change anything. */
export async function getEditor() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return user?.collection === "users" ? user : null
}
