// 連線的箭頭型態 (對應 ---, -->, o--o 等)
export enum EdgeLineType {
  SOLID = 'solid', // ---
  DOTTED = 'dotted', // -.-
  THICK = 'thick' // ===
}

// 強型別標記：標示該元素是否可以作為連線的 Source 或 Target
export interface IConnectable {
  readonly id: string
  readonly label: string
}

// 所有圖表元素的抽象介面 (節點或子圖)
export interface IGraphElement extends IConnectable {
  readonly type: 'node' | 'subgraph'
}

// 節點形狀 (Mermaid 的 shape syntax)
export enum NodeShape {
  RECT = 'rect', // [Default]
  ROUNDED = 'rounded', // ( )
  CIRCLE = 'circle', // (( ))
  DIAMOND = 'diamond', // <>
  HEXAGON = 'hexagon' // {{ }}
}

export class Node implements IGraphElement {
  readonly type = 'node' as const

  constructor(
    public readonly id: string,
    public readonly label: string,
    public readonly shape: NodeShape = NodeShape.RECT,
    // 原 Mermaid 若寫 B["Microservice1"]，quote 內的文字即 label
    public readonly metadata?: Record<string, unknown>
  ) {}
}

export class Subgraph implements IGraphElement {
  readonly type = 'subgraph' as const

  // 內部包含的子元素 (可以是 Node 或巢狀 Subgraph)
  private readonly _children: Map<string, IGraphElement> = new Map()

  constructor(
    public readonly id: string,
    public readonly label: string, // 對應 openshift["OpenShift"] 的 "OpenShift"
    children?: IGraphElement[]
  ) {
    if (children) {
      children.forEach(child => this._children.set(child.id, child))
    }
  }

  // 唯讀取得內部元素 (避免外部直接 mutate)
  public getChildren(): ReadonlyArray<IGraphElement> {
    return Array.from(this._children.values())
  }

  public getChildById(id: string): IGraphElement | undefined {
    return this._children.get(id)
  }

  public addChild(child: IGraphElement): void {
    this._children.set(child.id, child)
  }

  // 方便除錯或遍歷
  public hasChild(id: string): boolean {
    return this._children.has(id)
  }
}

export class Edge {
  constructor(
    public readonly id: string,
    // 重點：sourceId 和 targetId 不僅能填 Node.id，也能填 Subgraph.id
    public readonly sourceId: string,
    public readonly targetId: string,
    public readonly lineType: EdgeLineType = EdgeLineType.SOLID,
    public readonly label?: string, // Mermaid 邊上的文字
    // 是否為無向 (對應 --- 預設為 undirected，但 flowchart LR 實質有方向)
    public readonly isDirected: boolean = true
  ) {}

  // 工廠方法：處理 B --- C & D & n1 的多目標展開
  public static expandMultiTarget(
    baseId: string,
    sourceId: string,
    targetIds: string[],
    lineType: EdgeLineType = EdgeLineType.SOLID
  ): Edge[] {
    return targetIds.map(targetId =>
      new Edge(`${baseId}-${targetId}`, sourceId, targetId, lineType)
    )
  }
}

// ---- JSON 序列化結構 (與 fromJSON / toJSON 對應) ----

export interface NodeJSON {
  type: 'node'
  id: string
  label: string
  shape?: NodeShape
  metadata?: Record<string, unknown>
}

export interface SubgraphJSON {
  type: 'subgraph'
  id: string
  label: string
  children: GraphElementJSON[]
}

export type GraphElementJSON = NodeJSON | SubgraphJSON

export interface EdgeJSON {
  id: string
  source: string
  target: string
  lineType?: EdgeLineType
  label?: string
  isDirected?: boolean
}

export interface GraphJSON {
  nodes: GraphElementJSON[]
  edges: EdgeJSON[]
}

// 圖：聚合所有的圖表元素 (Node / Subgraph) 與邊 (Edge)
export class Graph {
  // 所有元素，以 id 為 key（Map 保證順序且去重）
  private readonly _elements: Map<string, IGraphElement> = new Map()
  private readonly _edges: Map<string, Edge> = new Map()

  constructor(elements: IGraphElement[] = [], edges: Edge[] = []) {
    elements.forEach(element => this.addElement(element))
    edges.forEach(edge => this.addEdge(edge))
  }

  // 新增單一元素（Node 或 Subgraph），同 id 時覆蓋
  public addElement(element: IGraphElement): void {
    this._elements.set(element.id, element)
  }

  public addElements(elements: IGraphElement[]): void {
    elements.forEach(element => this.addElement(element))
  }

  // 新增單一 Edge，同 id 時覆蓋
  public addEdge(edge: Edge): void {
    this._edges.set(edge.id, edge)
  }

  public addEdges(edges: Edge[]): void {
    edges.forEach(edge => this.addEdge(edge))
  }

  // 唯讀取得所有元素
  public getElements(): ReadonlyArray<IGraphElement> {
    return Array.from(this._elements.values())
  }

  // 僅取得 Node（不含 Subgraph）
  public getNodes(): Node[] {
    return this.getElements().filter(
      (element): element is Node => element.type === 'node'
    )
  }

  // 僅取得 Subgraph
  public getSubgraphs(): Subgraph[] {
    return this.getElements().filter(
      (element): element is Subgraph => element.type === 'subgraph'
    )
  }

  public getElementById(id: string): IGraphElement | undefined {
    return this._elements.get(id)
  }

  // 唯讀取得所有邊
  public getEdges(): ReadonlyArray<Edge> {
    return Array.from(this._edges.values())
  }

  public getEdgeById(id: string): Edge | undefined {
    return this._edges.get(id)
  }

  // 與指定元素（node 或 subgraph）相連的所有邊
  public getEdgesOf(elementId: string): Edge[] {
    return this.getEdges().filter(
      edge => edge.sourceId === elementId || edge.targetId === elementId
    )
  }

  // 檢查所有邊的兩端是否都存在於圖中
  public isValid(): boolean {
    return this.getEdges().every(
      edge => this._elements.has(edge.sourceId) && this._elements.has(edge.targetId)
    )
  }

  // 將整個圖序列化為純 JSON 物件（JSON.stringify(graph) 也會自動呼叫此方法）
  public toJSON(): GraphJSON {
    return {
      nodes: this.getElements().map(element => Graph.serializeElement(element)),
      edges: this.getEdges().map(edge => ({
        id: edge.id,
        source: edge.sourceId,
        target: edge.targetId,
        lineType: edge.lineType,
        label: edge.label,
        isDirected: edge.isDirected
      }))
    }
  }

  // 從純 JSON 物件重建圖（反向於 toJSON）
  public static fromJSON(json: GraphJSON): Graph {
    const graph = new Graph()
    json.nodes.forEach(element =>
      graph.addElement(Graph.deserializeElement(element))
    )
    json.edges.forEach(edge =>
      graph.addEdge(
        new Edge(
          edge.id,
          edge.source,
          edge.target,
          edge.lineType ?? EdgeLineType.SOLID,
          edge.label,
          edge.isDirected ?? true
        )
      )
    )
    return graph
  }

  private static serializeElement(element: IGraphElement): GraphElementJSON {
    if (element instanceof Subgraph) {
      return {
        type: 'subgraph',
        id: element.id,
        label: element.label,
        children: element.getChildren().map(child => Graph.serializeElement(child))
      }
    }
    // 此處只剩 Node（IGraphElement 只有 Node / Subgraph 兩種實作）
    const node = element as Node
    return {
      type: 'node',
      id: node.id,
      label: node.label,
      shape: node.shape,
      ...(node.metadata !== undefined ? { metadata: node.metadata } : {})
    }
  }

  private static deserializeElement(json: GraphElementJSON): IGraphElement {
    if (json.type === 'subgraph') {
      return new Subgraph(
        json.id,
        json.label,
        json.children.map(child => Graph.deserializeElement(child))
      )
    }
    return new Node(json.id, json.label, json.shape ?? NodeShape.RECT, json.metadata)
  }
}
