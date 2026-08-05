import { ElkTopologyLayout, type TopologyLayout } from './topology-layout'

// object representation of the network topology (see specs/Topology.md)

export interface IGraphElement {
  readonly id: string
  readonly label: string
  readonly type: 'node' | 'subgraph'
}

export interface NodeOptions {
  /** unique id, used to reference the node in edges */
  id: string
  /** display label (mermaid: `id["Label"]`) */
  label: string
}

/**
 * A single network entity (mermaid: `id["Label"]`).
 */
export class Node implements IGraphElement {
  readonly type = 'node' as const
  readonly id: string
  readonly label: string

  constructor({ id, label }: NodeOptions) {
    this.id = id
    this.label = label
  }
}

export interface SubgraphOptions {
  /** the subgraph id (mermaid: `subgraph id`) */
  id: string
  /** display label; defaults to the id (mermaid: `subgraph id["Label"]`) */
  label?: string
  /** child nodes or nested subgraphs */
  children?: IGraphElement[]
}

/**
 * A container grouping child elements (mermaid: `subgraph`).
 */
export class Subgraph implements IGraphElement {
  readonly type = 'subgraph' as const
  readonly id: string
  readonly label: string
  private readonly _children: Map<string, IGraphElement>

  constructor({ id, label, children }: SubgraphOptions) {
    this.id = id
    this.label = label ?? id
    this._children = new Map()
    children?.forEach(child => this._children.set(child.id, child))
  }

  public getChildren(): ReadonlyArray<IGraphElement> {
    return Array.from(this._children.values())
  }

  public getChildById(id: string): IGraphElement | undefined {
    return this._children.get(id)
  }

  public addChild(child: IGraphElement): void {
    this._children.set(child.id, child)
  }

  public hasChild(id: string): boolean {
    return this._children.has(id)
  }

  public static findDescendant(
    subgraph: Subgraph,
    id: string
  ): IGraphElement | undefined {
    const child = subgraph.getChildById(id)
    if (child !== undefined) {
      return child
    }
    for (const nested of subgraph.getChildren()) {
      if (nested instanceof Subgraph) {
        const found = Subgraph.findDescendant(nested, id)
        if (found !== undefined) {
          return found
        }
      }
    }
    return undefined
  }
}

export interface EdgeOptions {
  /** explicit id; when omitted, `${source}-${targets}` is generated */
  id?: string
  /** the source node/subgraph, or its id */
  source: string | IGraphElement
  /** edge label shown on the line (mermaid: `-- label ---`) */
  label?: string
  /**
   * a target node/subgraph or its id, or an array of them
   * (mermaid: `--- target` / `--- t1 & t2`)
   */
  targets: string | IGraphElement | Array<string | IGraphElement>
}

/**
 * A connection from a source element to one or more targets. Source and target
 * accept either an element (Node/Subgraph) or a plain id string.
 */
export class Edge {
  readonly id: string
  readonly sourceId: string
  readonly targetIds: string[]
  readonly label?: string

  constructor({ id, source, label, targets }: EdgeOptions) {
    this.sourceId = Edge.resolveId(source)
    this.label = label
    this.targetIds = Edge.resolveIds(targets)
    this.id = id ?? `${this.sourceId}-${this.targetIds.join('-')}`
  }

  private static resolveId(element: string | IGraphElement): string {
    return typeof element === 'string' ? element : element.id
  }

  private static resolveIds(
    targets: string | IGraphElement | Array<string | IGraphElement>
  ): string[] {
    return Array.isArray(targets) ? targets.map(this.resolveId) : [this.resolveId(targets)]
  }
}

export interface TopologyOptions {
  /** unique id; defaults to a generated uuid when omitted */
  id?: string
  /** human-readable name */
  name: string
  /** description */
  desc?: string
  /** how elements are positioned; defaults to ELK auto-layout */
  layout?: TopologyLayout
  /** top-level elements; children are nested inside subgraphs */
  elements?: IGraphElement[]
  /** connections between elements */
  edges?: Edge[]
}

/**
 * The graph of elements (nodes and subgraphs) connected by edges.
 */
export class Topology {
  readonly id: string
  readonly name: string
  readonly desc: string
  readonly layout: TopologyLayout
  private readonly _elements: Map<string, IGraphElement>
  private readonly _edges: Edge[]
  private readonly _flattened: IGraphElement[]

  constructor({
    id = crypto.randomUUID(),
    name,
    desc = '',
    layout = new ElkTopologyLayout(),
    elements = [],
    edges = []
  }: TopologyOptions) {
    this.id = id
    this.name = name
    this.desc = desc
    this.layout = layout
    this._elements = new Map(elements.map(element => [element.id, element]))
    this._edges = edges
    this._flattened = Topology.flatten(elements)
  }

  private static flatten(elements: IGraphElement[]): IGraphElement[] {
    const result: IGraphElement[] = []
    const visit = (element: IGraphElement): void => {
      result.push(element)
      if (element instanceof Subgraph) {
        element.getChildren().forEach(visit)
      }
    }
    elements.forEach(visit)
    return result
  }

  public getFlattenedElements(): ReadonlyArray<IGraphElement> {
    return Array.from(this._flattened)
  }

  public getElements(): ReadonlyArray<IGraphElement> {
    return Array.from(this._elements.values())
  }

  public getNodes(): Node[] {
    return this.getElements().filter((element): element is Node => element.type === 'node')
  }

  public getSubgraphs(): Subgraph[] {
    return this.getElements().filter(
      (element): element is Subgraph => element.type === 'subgraph'
    )
  }

  public getElementById(id: string): IGraphElement | undefined {
    return this._elements.get(id)
  }

  public getEdges(): Edge[] {
    return this._edges.flatMap(edge =>
      edge.targetIds.map(targetId =>
        new Edge({
          source: edge.sourceId,
          targets: [targetId],
          ...(edge.label !== undefined ? { label: edge.label } : {})
        })
      )
    )
  }

  public getEdgesOf(elementId: string): Edge[] {
    return this.getEdges().filter(
      edge => edge.sourceId === elementId || edge.targetIds[0] === elementId
    )
  }

  public isValid(): boolean {
    return this.getEdges().every(edge =>
      this.findElement(edge.sourceId) !== undefined
      && edge.targetIds.every(targetId => this.findElement(targetId) !== undefined)
    )
  }

  private findElement(id: string): IGraphElement | undefined {
    const element = this._elements.get(id)
    if (element !== undefined) {
      return element
    }
    for (const subgraph of this.getSubgraphs()) {
      const found = Subgraph.findDescendant(subgraph, id)
      if (found !== undefined) {
        return found
      }
    }
    return undefined
  }
}
