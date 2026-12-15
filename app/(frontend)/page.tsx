import { CategoryExplorer } from "@/components/category-explorer"
import { getEditor } from "@/lib/get-editor"
import { getStores } from "@/lib/get-stores"

// Read from Payload on every request, so edits show up right away.
export const dynamic = "force-dynamic"

export default async function Page() {
  const [{ stores, lastUpdated }, editor] = await Promise.all([
    getStores(),
    getEditor(),
  ])
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-5xl flex-col p-6">
      <CategoryExplorer
        stores={stores}
        totalCollections={stores.reduce((n, s) => n + s.collectionCount, 0)}
        lastUpdated={lastUpdated?.slice(0, 10) ?? null}
        canEdit={editor !== null}
      />
    </main>
  )
}
