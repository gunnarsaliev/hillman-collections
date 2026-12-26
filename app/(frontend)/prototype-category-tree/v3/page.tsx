import type { Metadata } from "next"

import { PrototypeCategoryTree } from "@/components/prototype-category-tree"
import tree from "@/data/prototype-category-tree/BG-v3.json"

export const metadata: Metadata = { title: "Prototype category tree v3" }

/** A proposed category tree, with the levels of the v3 breadcrumbs. Its data is the JSON file only, nothing is read from Payload. */
export default function Page() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-5xl flex-col p-6">
      <PrototypeCategoryTree tree={tree} version="v3" />
    </main>
  )
}
