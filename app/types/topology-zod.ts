// The wire-format module (see specs/EntityDesign.md): zod guards the input
// boundary and instantiates domain objects; plain mapping serializes back
// out to immutable DTOs.

import { z } from 'zod'
import { Edge, Node, Subgraph, Topology, type GraphElement } from './topology'

// ---------------------------------------------------------------- input
// Raw DTOs are immutable (read-only) — they are the wire format.

export const rawNodeSchema = z.strictObject({
  type: z.literal('node'),
  label: z.string()
})

export const rawSubgraphSchema = z.strictObject({
  type: z.literal('subgraph'),
  label: z.string()
})

export const rawElementSchema = z.discriminatedUnion('type', [rawNodeSchema, rawSubgraphSchema])

export const rawSubgraphContentSchema = z.strictObject({
  children: z.array(z.string())
})

export const rawEdgeSchema = z.strictObject({
  source: z.string(),
  targets: z.string(),
  label: z.string().optional()
})

export const rawTopologySchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  desc: z.string(),
  elements: z.record(z.string(), rawElementSchema),
  subgraphs: z.record(z.string(), rawSubgraphContentSchema),
  edges: z.record(z.string(), rawEdgeSchema)
}).superRefine((topology, ctx) => {
  for (const id of Object.keys(topology.elements)) {
    if (id.includes('-')) {
      ctx.addIssue({
        code: 'custom',
        path: ['elements', id],
        message: `Invalid element id "${id}": must not contain "-"`
      })
    }
  }
  for (const [subgraphId, content] of Object.entries(topology.subgraphs)) {
    for (const childId of content.children) {
      if (topology.elements[childId] === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['subgraphs', subgraphId, 'children'],
          message: `Unknown child id "${childId}" in subgraph "${subgraphId}"`
        })
      }
    }
  }
  for (const [edgeId, edge] of Object.entries(topology.edges)) {
    if (topology.elements[edge.source] === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['edges', edgeId],
        message: `Unknown edge source "${edge.source}"`
      })
    }
    if (topology.elements[edge.targets] === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['edges', edgeId],
        message: `Unknown edge target "${edge.targets}"`
      })
    }
  }
})

export type RawNode = z.infer<typeof rawNodeSchema>
export type RawSubgraph = z.infer<typeof rawSubgraphSchema>
export type RawElement = z.infer<typeof rawElementSchema>
export type RawSubgraphContent = z.infer<typeof rawSubgraphContentSchema>
export type RawEdge = z.infer<typeof rawEdgeSchema>
export type RawTopology = z.infer<typeof rawTopologySchema>

/** raw JSON -> Topology instance (validation + instantiation in one pass) */
export const topologySchema = rawTopologySchema.transform((raw): Topology => {
  const lookup: Record<string, GraphElement> = {}
  for (const [id, element] of Object.entries(raw.elements)) {
    lookup[id] = element.type === 'node'
      ? new Node({ id, label: element.label })
      : new Subgraph({ id, label: element.label })
  }
  for (const [id, content] of Object.entries(raw.subgraphs)) {
    const subgraph = lookup[id] as Subgraph
    subgraph.children = content.children.map(childId => lookup[childId]!)
  }
  const edges = Object.entries(raw.edges).map(([id, edge]) =>
    new Edge({
      id,
      source: lookup[edge.source]!,
      ...(edge.label !== undefined ? { label: edge.label } : {}),
      targets: [lookup[edge.targets]!]
    })
  )
  return new Topology({
    id: raw.id,
    name: raw.name,
    desc: raw.desc,
    elements: Object.values(lookup),
    edges
  })
})

// ---------------------------------------------------------------- output

/** Topology instance -> immutable raw JSON. Plain mapping; no zod on the way out. */
export function serializeTopology(topology: Topology): RawTopology {
  const elements: Record<string, RawElement> = {}
  for (const node of topology.nodes) {
    elements[node.id] = { type: 'node', label: node.label }
  }
  for (const subgraph of topology.subgraphs) {
    elements[subgraph.id] = { type: 'subgraph', label: subgraph.label }
  }

  const subgraphs: Record<string, RawSubgraphContent> = {}
  for (const subgraph of topology.subgraphs) {
    subgraphs[subgraph.id] = { children: subgraph.children.map(child => child.id) }
  }

  const edges: Record<string, RawEdge> = {}
  for (const edge of topology.edges) {
    for (const target of edge.targets) {
      edges[`${edge.source.id}-${target.id}`] = {
        source: edge.source.id,
        ...(edge.label !== undefined ? { label: edge.label } : {}),
        targets: target.id
      }
    }
  }

  return {
    id: topology.id,
    name: topology.name,
    desc: topology.desc,
    elements,
    subgraphs,
    edges
  } satisfies RawTopology
}
