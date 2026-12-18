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
  /** A control right after the label, outside the button that opens the folder. */
  labelAction?: React.ReactNode
  /** A line of text below the label. */
  description?: React.ReactNode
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
  labelAction,
  description,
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
        {/* Clicking anywhere here opens the folder; the button does it for the keyboard. */}
        <div
          onClick={() => onOpenChange(!open)}
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1 pr-2",
            className
          )}
          style={{ paddingLeft: `${level * 1.25 + 0.25}rem` }}
        >
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <ChevronRight
                  className={cn(
                    "size-3.5 shrink-0 text-muted-foreground transition-transform",
                    open && "rotate-90"
                  )}
                />
                <Icon className="size-4 shrink-0 text-amber-500" />
                <span className="min-w-0 truncate">{label}</span>
              </button>
              {labelAction && (
                <span
                  className="flex shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {labelAction}
                </span>
              )}
            </div>
            {description && (
              <span className="flex min-w-0 pl-[2.625rem]">{description}</span>
            )}
          </div>
          {meta}
        </div>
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
