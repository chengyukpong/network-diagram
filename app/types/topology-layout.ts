// layout is a separate concern from the topology itself: the topology has no
// layout concept, and the frontend can switch layouts at will (specs/Topology.md).
// Layouts are pure functions over Topology instances; no entity classes.

import ELK, { type ElkNode } from 'elkjs/lib/elk.bundled.js'
import { z } from 'zod'
import type { GraphElement, Topology } from './topology'

export const nodeLayoutSchema = z.strictObject({
  x: z.number(),
  y: z.number()
})

export const subgraphLayoutSchema = z.strictObject({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number()
})

export const layoutRecordSchema = z.union([nodeLayoutSchema, subgraphLayoutSchema])

export const absoluteLayoutSchema = z.strictObject({
  type: z.literal('absolute'),
  theme: z.string().optional(),
  records: z.record(z.string(), layoutRecordSchema)
})

export const elkLayoutSchema = z.strictObject({
  type: z.literal('elk'),
  theme: z.string().optional(),
  direction: z.enum(['LR', 'TB'])
})

export const layoutSchema = z.discriminatedUnion('type', [absoluteLayoutSchema, elkLayoutSchema])

export type NodeLayoutJSON = z.infer<typeof nodeLayoutSchema>
export type SubgraphLayoutJSON = z.infer<typeof subgraphLayoutSchema>
export type LayoutRecordJSON = z.infer<typeof layoutRecordSchema>
export type AbsoluteLayoutJSON = z.infer<typeof absoluteLayoutSchema>
export type ElkLayoutJSON = z.infer<typeof elkLayoutSchema>
export type LayoutJSON = z.infer<typeof layoutSchema>
export type LayoutDirection = 'LR' | 'TB'

export interface LayoutPosition {
  x: number
  y: number
}

export interface LayoutSize {
  width: number
  height: number
}

export interface ComputedLayout {
  positions: Record<string, LayoutPosition>
  sizes: Record<string, LayoutSize>
}

/** estimated node size fed to ELK for leaf nodes */
const NODE_WIDTH = 140
const NODE_HEIGHT = 48

/**
 * Auto-layout via ELK (the engine behind mermaid's `layout: elk`).
 * Positions are relative to the parent subgraph (or the canvas for top-level
 * elements).
 */
export async function computeElkLayout(
  topology: Topology,
  direction: LayoutDirection = 'LR'
): Promise<ComputedLayout> {
  const elk = new ELK()
  const graph = buildElkGraph(topology, direction)
  const result = await elk.layout(graph)
  return flattenElkResult(result.children ?? [])
}

function buildElkGraph(topology: Topology, direction: LayoutDirection): ElkNode {
  const childIds = new Set(
    topology.subgraphs.flatMap(subgraph => subgraph.children.map(child => child.id))
  )
  const topLevel = [...topology.subgraphs, ...topology.nodes].filter(
    element => !childIds.has(element.id)
  )
  return {
    id: 'root',
    layoutOptions: {
      'elk.direction': direction === 'LR' ? 'RIGHT' : 'DOWN',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN'
    },
    children: topLevel.map(element => toElkNode(element)),
    edges: topology.getEdges().map(edge => ({
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target]
    }))
  }
}

function toElkNode(element: GraphElement): ElkNode {
  if (element.kind === 'subgraph') {
    return {
      id: element.id,
      children: element.children.map(toElkNode)
    }
  }
  return { id: element.id, width: NODE_WIDTH, height: NODE_HEIGHT }
}

function flattenElkResult(nodes: ElkNode[]): ComputedLayout {
  const positions: Record<string, LayoutPosition> = {}
  const sizes: Record<string, LayoutSize> = {}
  const visit = (node: ElkNode): void => {
    positions[node.id] = { x: node.x ?? 0, y: node.y ?? 0 }
    sizes[node.id] = { width: node.width ?? 0, height: node.height ?? 0 }
    if (node.children !== undefined) {
      node.children.forEach(visit)
    }
  }
  nodes.forEach(visit)
  return { positions, sizes }
}

/**
 * Resolves a layout into element positions/sizes. Absolute layouts use their
 * records directly; elk layouts are computed client-side via ELK.
 */
export async function layoutToPositions(
  topology: Topology,
  layout: LayoutJSON
): Promise<ComputedLayout> {
  if (layout.type === 'absolute') {
    const positions: Record<string, LayoutPosition> = {}
    const sizes: Record<string, LayoutSize> = {}
    for (const [id, record] of Object.entries(layout.records)) {
      positions[id] = { x: record.x, y: record.y }
      if ('width' in record) {
        sizes[id] = { width: record.width, height: record.height }
      }
    }
    return { positions, sizes }
  }
  return computeElkLayout(topology, layout.direction)
}
