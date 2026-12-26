import Link from "next/link"

import { cn } from "@/lib/utils"

export type PrototypeVersion = "v1" | "v2" | "v3"

/** Switches between the versions of a prototype: v1 is at `path`, the others below it. */
export function VersionNav({
  path,
  versions,
  version,
}: {
  path: string
  versions: PrototypeVersion[]
  version: PrototypeVersion
}) {
  return (
    <nav
      aria-label="Version"
      className="inline-flex shrink-0 rounded-lg border p-0.5"
    >
      {versions.map((v) => (
        <Link
          key={v}
          href={v === "v1" ? path : `${path}/${v}`}
          aria-current={v === version ? "page" : undefined}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            v === version
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {v}
        </Link>
      ))}
    </nav>
  )
}
