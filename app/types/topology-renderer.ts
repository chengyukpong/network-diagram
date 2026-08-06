import type { FlattenedElement, Topology } from './topology'
import { layoutToPositions, type LayoutJSON } from './topology-layout'

export interface VueFlowNode {
  id: string
  type: 'simple' | 'subflow'
  position: { x: number, y: number }
  data: { label: string }
  parentNode?: string
  extent?: 'parent'
  style?: Record<string, string | number>
}

export interface VueFlowEdge {
  id: string
  source: string
  target: string
  label?: string
  /** keeps edges above subgraph (subflow) node boxes */
  zIndex?: number
}

export interface VueFlowGraph {
  nodes: VueFlowNode[]
  edges: VueFlowEdge[]
}

/**
 * Converts a topology into the VueFlow node/edge shape.
 * Applies the given layout first (computed for elk layouts, no-op for absolute).
 */
export async function toVueFlow(
  topology: Topology,
  layout: LayoutJSON
): Promise<VueFlowGraph> {
  const { positions, sizes } = await layoutToPositions(topology, layout)
  const parents = topology.buildParentMap()
  const nodes = topology.flattenElements().map(element => toVueFlowNode(element, positions, sizes, parents))
  const edges = topology.getEdges().map(edge => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    zIndex: 1,
    ...(edge.label !== undefined ? { label: edge.label } : {})
  }))
  return { nodes, edges }
}

function toVueFlowNode(
  element: FlattenedElement,
  positions: Record<string, { x: number, y: number }>,
  sizes: Record<string, { width: number, height: number }>,
  parents: Map<string, string>
): VueFlowNode {
  const node: VueFlowNode = {
    id: element.id,
    type: element.kind === 'subgraph' ? 'subflow' : 'simple',
    position: positions[element.id] ?? { x: 0, y: 0 },
    data: { label: element.label }
  }
  const parentId = parents.get(element.id)
  if (parentId !== undefined) {
    node.parentNode = parentId
    node.extent = 'parent'
  }
  if (element.kind === 'subgraph') {
    const size = sizes[element.id]
    if (size !== undefined) {
      node.style = { width: `${size.width}px`, height: `${size.height}px` }
    }
  }
  return node
}
