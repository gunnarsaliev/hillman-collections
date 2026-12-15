"use client"

import * as React from "react"
import { ChevronRight, FileText, Folder, FolderOpen } from "lucide-react"

import { cn } from "@/lib/utils"

type TreeProps = React.ComponentProps<"ul">

function Tree({ className, ...props }: TreeProps) {
  return (
    <ul
      role="tree"
      data-slot="tree"
      className={cn("flex flex-col text-sm", className)}
      {...props}
    />
  )
}

type TreeFolderProps = {
  label: React.ReactNode
  meta?: React.ReactNode
  /** Controls at the end of the row, outside the button that opens the folder. */
  actions?: React.ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  level?: number
  className?: string
  children?: React.ReactNode
}

function TreeFolder({
  label,
  meta,
  actions,
  open,
  onOpenChange,
  level = 0,
  className,
  children,
}: TreeFolderProps) {
  const Icon = open ? FolderOpen : Folder
  return (
    <li
      role="treeitem"
      aria-expanded={open}
      aria-selected={false}
      data-slot="tree-folder"
      className="flex flex-col"
    >
      <div className="flex items-center gap-1 rounded-md pr-1 hover:bg-muted">
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          className={cn(
            "group flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1 pr-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            className
          )}
          style={{ paddingLeft: `${level * 1.25 + 0.25}rem` }}
        >
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-90"
            )}
          />
          <Icon className="size-4 shrink-0 text-amber-500" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {meta}
        </button>
        {actions}
      </div>
      {open && (
        <ul role="group" className="relative flex flex-col">
          <span
            aria-hidden
            className="absolute top-0 bottom-1 w-px bg-border"
            style={{ left: `${level * 1.25 + 0.95}rem` }}
          />
          {children}
        </ul>
      )}
    </li>
  )
}

type TreeFileProps = {
  level?: number
  icon?: React.ReactNode
  className?: string
  children: React.ReactNode
}

function TreeFile({ level = 0, icon, className, children }: TreeFileProps) {
  return (
    <li
      role="treeitem"
      aria-selected={false}
      data-slot="tree-file"
      className={cn(
        "flex items-center gap-1.5 rounded-md py-1 pr-2 hover:bg-muted/60",
        className
      )}
      style={{ paddingLeft: `${level * 1.25 + 1.35}rem` }}
    >
      {icon ?? <FileText className="size-4 shrink-0 text-muted-foreground" />}
      {children}
    </li>
  )
}

export { Tree, TreeFolder, TreeFile }
