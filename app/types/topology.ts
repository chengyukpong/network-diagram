// Domain model (see specs/EntityDesign.md): mutable plain classes with
// constructors, smart defaults, read-only accessors and simple mutating
// methods. The zod input boundary and output serialization live in
// topology-zod.ts; this module has no zod dependency.

export interface NodeOptions {
  id: string
  /** display label; defaults to the id */
  label?: string
}

/** a single network entity (mermaid: `id["Label"]`) */
export class Node {
  readonly kind = 'node' as const
  id: string
  label: string

  constructor({ id, label }: NodeOptions) {
    this.id = id
    this.label = label ?? id
  }
}

export interface SubgraphOptions {
  id: string
  /** display label; defaults to the id */
  label?: string
  children?: GraphElement[]
}

/** a container grouping child elements (mermaid: `subgraph`) */
export class Subgraph {
  readonly kind = 'subgraph' as const
  id: string
  label: string
  children: GraphElement[]

  constructor({ id, label, children = [] }: SubgraphOptions) {
    this.id = id
    this.label = label ?? id
    this.children = children
  }
}

export type GraphElement = Node | Subgraph

export interface EdgeOptions {
  /** edge id (raw JSON key), e.g. `${source}-${targets}` */
  id: string
  source: GraphElement
  /** edge label shown on the line (mermaid: `-- label ---`) */
  label?: string
  targets: GraphElement[]
}

/** a connection from a source element to one or more targets */
export class Edge {
  id: string
  source: GraphElement
  label?: string
  targets: GraphElement[]

  constructor({ id, source, label, targets }: EdgeOptions) {
    this.id = id
    this.source = source
    this.label = label
    this.targets = targets
  }
}

export interface TopologyOptions {
  id: string
  name: string
  desc?: string
  /** flat or nested elements; the constructor flattens nested children */
  elements: GraphElement[]
  edges: Edge[]
}

export interface FlattenedElement {
  id: string
  label: string
  kind: 'node' | 'subgraph'
}

export interface TopologyEdge {
  id: string
  source: string
  target: string
  label?: string
}

/** the graph of nodes and subgraphs connected by edges */
export class Topology {
  id: string
  name: string
  desc: string
  nodes: Node[]
  subgraphs: Subgraph[]
  edges: Edge[]
  lookup: Record<string, GraphElement>

  constructor({ id, name, desc = '', elements, edges }: TopologyOptions) {
    this.id = id
    this.name = name
    this.desc = desc
    const flat = flattenGraph(elements)
    this.nodes = flat.filter((element): element is Node => element.kind === 'node')
    this.subgraphs = flat.filter((element): element is Subgraph => element.kind === 'subgraph')
    this.edges = edges
    this.lookup = Object.fromEntries(flat.map(element => [element.id, element]))
  }

  /** the node with the given id, if it is a node */
  public getNode(id: string): Node | undefined {
    const entity = this.lookup[id]
    return entity?.kind === 'node' ? entity : undefined
  }

  /** number of all elements (nodes and subgraphs) */
  public getElementCount(): number {
    return Object.keys(this.lookup).length
  }

  /** one pair per (edge, target), resolved to id strings */
  public getEdges(): TopologyEdge[] {
    return this.edges.flatMap(edge =>
      edge.targets.map(target => ({
        id: edge.id,
        source: edge.source.id,
        target: target.id,
        ...(edge.label !== undefined ? { label: edge.label } : {})
      }))
    )
  }

  /** all elements in pre-order: top-level subgraphs then nodes, recursing into children */
  public flattenElements(): FlattenedElement[] {
    const childIds = new Set(
      this.subgraphs.flatMap(subgraph => subgraph.children.map(child => child.id))
    )
    const result: FlattenedElement[] = []
    const visit = (element: GraphElement): void => {
      result.push({ id: element.id, label: element.label, kind: element.kind })
      if (element.kind === 'subgraph') {
        element.children.forEach(visit)
      }
    }
    for (const element of [...this.subgraphs, ...this.nodes]) {
      if (!childIds.has(element.id)) {
        visit(element)
      }
    }
    return result
  }

  /** maps every element id to the id of its (innermost) parent subgraph */
  public buildParentMap(): Map<string, string> {
    const parents = new Map<string, string>()
    for (const subgraph of this.subgraphs) {
      for (const child of subgraph.children) {
        parents.set(child.id, subgraph.id)
      }
    }
    return parents
  }

  /** renames a node in place; a no-op for unknown ids */
  public updateNodeLabel(id: string, newLabel: string): void {
    const node = this.getNode(id)
    if (node !== undefined) {
      node.label = newLabel
    }
  }
}

function flattenGraph(elements: GraphElement[]): GraphElement[] {
  const result: GraphElement[] = []
  const seen = new Set<string>()
  const visit = (element: GraphElement): void => {
    if (seen.has(element.id)) {
      return
    }
    seen.add(element.id)
    result.push(element)
    if (element.kind === 'subgraph') {
      element.children.forEach(visit)
    }
  }
  elements.forEach(visit)
  return result
}
