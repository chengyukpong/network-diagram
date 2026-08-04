// object representation of the network topology (see specs/Topology.md)

export interface IGraphElement {
  readonly id: string
  readonly label: string
  readonly type: 'node' | 'subgraph'
}

export class Node implements IGraphElement {
  readonly type = 'node' as const

  constructor(
    public readonly id: string,
    public readonly label: string
  ) {}
}

export class Subgraph implements IGraphElement {
  readonly type = 'subgraph' as const
  readonly id: string
  readonly label: string
  private readonly _children: Map<string, IGraphElement>

  constructor(
    id: string,
    labelOrChildren?: string | IGraphElement[],
    children?: IGraphElement[]
  ) {
    this.id = id
    this._children = new Map()
    if (typeof labelOrChildren === 'string') {
      this.label = labelOrChildren
      children?.forEach(child => this._children.set(child.id, child))
    } else {
      this.label = id
      labelOrChildren?.forEach(child => this._children.set(child.id, child))
    }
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

export class Edge {
  readonly id: string
  readonly sourceId: string
  readonly targetIds: string[]
  readonly label?: string

  constructor(
    source: string | IGraphElement,
    labelOrTargets: string | IGraphElement | Array<string | IGraphElement>,
    target?: string | IGraphElement | Array<string | IGraphElement>
  ) {
    this.sourceId = Edge.resolveId(source)
    if (target !== undefined) {
      this.label = labelOrTargets as string
      this.targetIds = Edge.resolveIds(target)
    } else {
      this.targetIds = Edge.resolveIds(labelOrTargets)
    }
    this.id = `${this.sourceId}-${this.targetIds.join('-')}`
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

export class Topology {
  private readonly _elements: Map<string, IGraphElement>
  private readonly _edges: Edge[]

  constructor(elements: IGraphElement[] = [], edges: Edge[] = []) {
    this._elements = new Map(elements.map(element => [element.id, element]))
    this._edges = edges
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
        edge.label !== undefined
          ? new Edge(edge.sourceId, edge.label, [targetId])
          : new Edge(edge.sourceId, [targetId])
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
