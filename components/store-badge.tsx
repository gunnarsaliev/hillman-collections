import type { StoreCode } from "@/lib/categories"
import { cn } from "@/lib/utils"

const STORE_STYLES: Record<StoreCode, string> = {
  USA: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  UK: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  INTL: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  DE: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  FR: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  RO: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  BG: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
}

export function StoreBadge({ code }: { code: StoreCode }) {
  return (
    <span
      className={cn(
        "inline-flex w-11 shrink-0 justify-center rounded px-1 py-0.5 font-mono text-[10px] font-semibold",
        STORE_STYLES[code]
      )}
    >
      {code}
    </span>
  )
}
