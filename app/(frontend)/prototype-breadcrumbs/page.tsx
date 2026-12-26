import type { Metadata } from "next"

import { PrototypeBreadcrumbs } from "@/components/prototype-breadcrumbs"
import data from "@/data/prototype-breadcrumbs/BG.json"

export const metadata: Metadata = { title: "Prototype breadcrumbs" }

/** Proposed breadcrumbs. Their data is the JSON file only, nothing is read from Payload. */
export default function Page() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-5xl flex-col p-6">
      <PrototypeBreadcrumbs data={data} language="bg" version="v1" />
    </main>
  )
}
