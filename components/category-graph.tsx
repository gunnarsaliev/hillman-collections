"use client"

import * as React from "react"
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react"
import { ChevronRight } from "lucide-react"
import { useTheme } from "next-themes"

import "@xyflow/react/dist/style.css"

import { ItemMenu, type Target } from "@/components/category-editor"
import { EnglishTooltip } from "@/components/english-tooltip"
import { StoreBadge } from "@/components/store-badge"
import type { CategorySummary, StoreCode, StoreSummary } from "@/lib/categories"
import { cn } from "@/lib/utils"

/** Stores after filtering; `count` is the number of distinct visible collections. */
export type GraphStore = Omit<StoreSummary, "categories"> & {
  count: number
  categories: (CategorySummary & { count: number })[]
}

type TreeItem = {
  id: string
  label: string
  /** English name of a category, shown on hover. */
  nameEn?: string
  /** Tooltip, e.g. the collection handle. */
  title?: string
  store?: StoreCode
  count?: number
  strong?: boolean
  isAll?: boolean
  /** Not shown in the Online Store. */
  inactive?: boolean
  /** The record its "…" menu edits. */
  target: Target
  children?: TreeItem[]
}

type ItemData = Omit<TreeItem, "children"> & {
  depth: number
  expandable: boolean
  expanded: boolean
  onToggle: (
    id: string,
    next: boolean,
    depth: number,
    element: HTMLElement
  ) => void
}
type ItemNode = Node<ItemData, "item">

const NODE_WIDTH = 280
const NODE_HEIGHT = 34
const COLUMN = NODE_WIDTH + 60
const ROW = NODE_HEIGHT + 8
const MARGIN = 24
const START = { x: MARGIN, y: MARGIN, zoom: 1 }

function toTree(stores: GraphStore[]): TreeItem[] {
  return stores.map((store) => ({
    id: store.code,
    label: store.name,
    target: { type: "store", docId: store.docId },
    store: store.code,
    strong: true,
    count: store.count,
    children: store.categories.map((cat) => ({
      id: cat.id,
      label: cat.name,
      nameEn: cat.nameEn,
      target: { type: "main", docId: cat.docId },
      strong: true,
      count: cat.count,
      children: cat.subcategories.map((sub) => ({
        id: sub.id,
        label: sub.name,
        nameEn: sub.nameEn,
        target: { type: "category", docId: sub.docId },
        strong: sub.isAll,
        isAll: sub.isAll,
        count: sub.collections.length,
        // A collection is also in the "All …" entry, so prefix its id.
        children: sub.collections.map((c) => ({
          id: `${sub.id}/${c.id}`,
          label: c.title,
          target: { type: "collection", docId: c.docId },
          title: `${c.title}\n/${c.handle}${c.inactive ? "\nInactive" : ""}`,
          inactive: c.inactive,
        })),
      })),
    })),
  }))
}

/**
 * Left-to-right tree layout: one column per level, and each parent sits level with
 * its first child. Expanding a node therefore only pushes down what is below it.
 */
function layout(
  roots: TreeItem[],
  isOpen: (id: string) => boolean,
  onToggle: ItemData["onToggle"]
) {
  const nodes: ItemNode[] = []
  const edges: Edge[] = []
  let row = 0

  const visit = (item: TreeItem, depth: number, parent?: string) => {
    const { children = [], ...rest } = item
    const expanded = isOpen(item.id)
    nodes.push({
      id: item.id,
      type: "item",
      position: { x: depth * COLUMN, y: row * ROW },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      data: {
        ...rest,
        depth,
        expandable: children.length > 0,
        expanded,
        onToggle,
      },
    })
    if (parent)
      edges.push({
        id: `${parent}->${item.id}`,
        source: parent,
        target: item.id,
      })
    if (expanded && children.length > 0)
      children.forEach((child) => visit(child, depth + 1, item.id))
    else row++
  }
  roots.forEach((root) => visit(root, 0))
  return { nodes, edges }
}

function Item({ id, data }: NodeProps<ItemNode>) {
  const content = (
    <>
      {data.store && <StoreBadge code={data.store} />}
      <EnglishTooltip
        name={data.label}
        nameEn={data.nameEn ?? ""}
        showName
        className={cn(
          "min-w-0 flex-1 truncate",
          data.strong && "font-medium",
          data.inactive && "text-muted-foreground line-through"
        )}
      />
      {data.count !== undefined && (
        <span className="shrink-0 rounded-full bg-muted px-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
          {data.count}
        </span>
      )}
      {data.expandable && (
        <ChevronRight
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            data.expanded && "rotate-90"
          )}
        />
      )}
    </>
  )
  // React Flow turns off pointer events on nodes that cannot be dragged or selected.
  const className =
    "flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-xs"
  // Categories have their own tooltip.
  const title = data.nameEn ? undefined : (data.title ?? data.label)

  return (
    <>
      {data.depth > 0 && (
        <Handle
          type="target"
          position={Position.Left}
          isConnectable={false}
          className="opacity-0"
        />
      )}
      <div
        className={cn(
          "pointer-events-auto flex size-full items-center rounded-lg border bg-card text-card-foreground",
          data.expanded && data.expandable && "border-foreground/40"
        )}
      >
        {data.expandable ? (
          <button
            type="button"
            title={title}
            aria-expanded={data.expanded}
            onClick={(e) =>
              data.onToggle(id, !data.expanded, data.depth, e.currentTarget)
            }
            className={cn(
              className,
              "nopan cursor-pointer outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
            )}
          >
            {content}
          </button>
        ) : (
          <div title={title} className={className}>
            {content}
          </div>
        )}
        <ItemMenu
          target={data.target}
          name={data.label}
          isAll={data.isAll}
          className="nopan mr-1"
        />
      </div>
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="opacity-0"
      />
    </>
  )
}

const nodeTypes = { item: Item }

type Props = {
  stores: GraphStore[]
  isOpen: (id: string) => boolean
  onToggle: (id: string, next: boolean) => void
  /** When this changes (new search or store filter) the view returns to the start. */
  resetKey: string
}

function Graph({ stores, isOpen, onToggle, resetKey }: Props) {
  const { resolvedTheme } = useTheme()
  const { getViewport, setViewport } = useReactFlow()

  React.useEffect(() => {
    setViewport(START)
  }, [resetKey, setViewport])

  const handleToggle: ItemData["onToggle"] = (id, next, depth, element) => {
    onToggle(id, next)
    const canvas = element.closest(".react-flow")
    if (!next || !canvas) return
    // Slide left if the newly opened column would be cut off on the right.
    const { x, y, zoom } = getViewport()
    const right = ((depth + 1) * COLUMN + NODE_WIDTH) * zoom + x
    const overflow = right + MARGIN - canvas.clientWidth
    if (overflow > 0)
      setViewport({ x: x - overflow, y, zoom }, { duration: 300 })
  }

  const roots = React.useMemo(() => toTree(stores), [stores])
  const { nodes, edges } = layout(roots, isOpen, handleToggle)

  return (
    <div className="h-[75vh] min-h-96">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        forceColorMode={resolvedTheme === "dark" ? "dark" : "light"}
        defaultViewport={START}
        minZoom={0.1}
        maxZoom={1.5}
        panOnScroll
        zoomOnDoubleClick={false}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        onlyRenderVisibleElements
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}

export function CategoryGraph(props: Props) {
  return (
    <ReactFlowProvider>
      <Graph {...props} />
    </ReactFlowProvider>
  )
}
