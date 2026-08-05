import { Subgraph, type IGraphElement, type Topology } from './topology'
import type { TopologyLayout } from './topology-layout'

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
}

export interface VueFlowGraph {
  nodes: VueFlowNode[]
  edges: VueFlowEdge[]
}

/**
 * Converts a topology into the VueFlow node/edge shape.
 * Applies the topology's layout first when it is auto-layout (ELK).
 */
export async function toVueFlow(topology: Topology): Promise<VueFlowGraph> {
  await topology.layout.apply(topology)
  const parents = buildParentMap(topology)
  const nodes = topology.getFlattenedElements().map(element => toVueFlowNode(element, topology.layout, parents))
  const edges = topology.getEdges().map(edge => ({
    id: edge.id,
    source: edge.sourceId,
    target: edge.targetIds[0] ?? '',
    ...(edge.label !== undefined ? { label: edge.label } : {})
  }))
  return { nodes, edges }
}

function toVueFlowNode(
  element: IGraphElement,
  layout: TopologyLayout,
  parents: Map<string, string>
): VueFlowNode {
  const node: VueFlowNode = {
    id: element.id,
    type: element.type === 'subgraph' ? 'subflow' : 'simple',
    position: layout.getPosition(element.id) ?? { x: 0, y: 0 },
    data: { label: element.label }
  }
  const parentId = parents.get(element.id)
  if (parentId !== undefined) {
    node.parentNode = parentId
    node.extent = 'parent'
  }
  if (element.type === 'subgraph') {
    const size = layout.getSize(element.id)
    if (size !== undefined) {
      node.style = { width: `${size.width}px`, height: `${size.height}px` }
    }
  }
  return node
}

function buildParentMap(topology: Topology): Map<string, string> {
  const parents = new Map<string, string>()
  const visit = (subgraph: Subgraph): void => {
    for (const child of subgraph.getChildren()) {
      parents.set(child.id, subgraph.id)
      if (child instanceof Subgraph) {
        visit(child)
      }
    }
  }
  topology.getSubgraphs().forEach(visit)
  return parents
}
