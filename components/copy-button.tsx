"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Copies text; `copied` is true for a moment after it worked. */
export function useCopy() {
  const [copied, setCopied] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch (error) {
      console.error("Could not copy to the clipboard.", error)
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1500)
  }
  return { copied, copy }
}

/** A small button that copies the name, or the slug, shown next to it. */
export function CopyNameButton({
  name,
  what = "name",
  className,
}: {
  name: string
  what?: "name" | "slug"
  className?: string
}) {
  const { copied, copy } = useCopy()
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      title={copied ? "Copied" : `Copy ${what}`}
      aria-label={copied ? `Copied ${name}` : `Copy ${what} ${name}`}
      onClick={() => copy(name)}
      className={cn("-my-1 text-muted-foreground", className)}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  )
}
