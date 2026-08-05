import ELK, { type ElkNode } from 'elkjs/lib/elk.bundled.js'
import { Subgraph, type IGraphElement, type Topology } from './topology'

export interface LayoutPosition {
  x: number
  y: number
}

export interface LayoutSize {
  width: number
  height: number
}

export type LayoutDirection = 'LR' | 'TB'

export interface NodeLayoutJSON {
  x: number
  y: number
}

export interface SubgraphLayoutJSON {
  x: number
  y: number
  width: number
  height: number
}

export interface AbsoluteLayoutJSON {
  type: 'absolute'
  theme?: string
  records: Record<string, NodeLayoutJSON | SubgraphLayoutJSON>
}

export interface ElkLayoutJSON {
  type: 'elk'
  theme?: string
  direction: LayoutDirection
}

export type LayoutJSON = AbsoluteLayoutJSON | ElkLayoutJSON

/** estimated node size fed to ELK for leaf nodes */
const NODE_WIDTH = 140
const NODE_HEIGHT = 48

export abstract class TopologyLayout {
  abstract readonly type: 'absolute' | 'elk'
  readonly theme?: string

  public abstract getPosition(id: string): LayoutPosition | undefined

  public abstract getSize(id: string): LayoutSize | undefined

  /** computes positions for auto layouts; no-op for absolute layouts */
  public abstract apply(topology: Topology): Promise<void>
}

export interface NodeLayoutOptions {
  /** id of the node this record positions */
  item_id: string
  /** x offset relative to the parent subgraph (or the canvas for top-level elements) */
  x: number
  /** y offset relative to the parent subgraph (or the canvas for top-level elements) */
  y: number
}

export class NodeLayout {
  readonly item_id: string
  readonly x: number
  readonly y: number

  constructor({ item_id, x, y }: NodeLayoutOptions) {
    this.item_id = item_id
    this.x = x
    this.y = y
  }
}

export interface SubgraphLayoutOptions {
  /** id of the subgraph this record positions */
  item_id: string
  /** x offset relative to the parent subgraph (or the canvas for top-level elements) */
  x: number
  /** y offset relative to the parent subgraph (or the canvas for top-level elements) */
  y: number
  /** rendered width of the subgraph box */
  width: number
  /** rendered height of the subgraph box */
  height: number
}

export class SubgraphLayout {
  readonly item_id: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number

  constructor({ item_id, x, y, width, height }: SubgraphLayoutOptions) {
    this.item_id = item_id
    this.x = x
    this.y = y
    this.width = width
    this.height = height
  }
}

export interface AbsoluteTopologyLayoutOptions {
  /** display theme (mermaid style), stored for rendering */
  theme?: string
  /** explicit positions, one record per positioned element */
  records: Array<NodeLayout | SubgraphLayout>
}

/** positions every element explicitly; no computation happens */
export class AbsoluteTopologyLayout extends TopologyLayout {
  override readonly type = 'absolute' as const
  override readonly theme?: string
  private readonly _records: Array<NodeLayout | SubgraphLayout>

  constructor({ theme, records }: AbsoluteTopologyLayoutOptions) {
    super()
    this.theme = theme
    this._records = records
  }

  public override getPosition(id: string): LayoutPosition | undefined {
    const record = this._records.find(r => r.item_id === id)
    return record !== undefined ? { x: record.x, y: record.y } : undefined
  }

  public getRecords(): ReadonlyArray<NodeLayout | SubgraphLayout> {
    return Array.from(this._records)
  }

  public override getSize(id: string): LayoutSize | undefined {
    const record = this._records.find(
      (r): r is SubgraphLayout => r instanceof SubgraphLayout && r.item_id === id
    )
    return record !== undefined ? { width: record.width, height: record.height } : undefined
  }

  public override async apply(): Promise<void> {
    // no-op: positions are explicit
  }
}

export interface ElkTopologyLayoutOptions {
  /** display theme (mermaid style), stored for rendering */
  theme?: string
  /** layout direction; defaults to 'LR' (flowchart LR) */
  direction?: LayoutDirection
}

/**
 * Auto-layout via ELK (the engine behind mermaid's `layout: elk`).
 * Positions are computed by {@link apply} and are relative to the parent
 * subgraph (or the canvas for top-level elements).
 */
export class ElkTopologyLayout extends TopologyLayout {
  override readonly type = 'elk' as const
  override readonly theme?: string
  readonly direction: LayoutDirection
  private _positions: Record<string, LayoutPosition> = {}
  private _sizes: Record<string, LayoutSize> = {}

  constructor({ theme, direction = 'LR' }: ElkTopologyLayoutOptions = {}) {
    super()
    this.theme = theme
    this.direction = direction
  }

  public override getPosition(id: string): LayoutPosition | undefined {
    return this._positions[id]
  }

  public override getSize(id: string): LayoutSize | undefined {
    return this._sizes[id]
  }

  public override async apply(topology: Topology): Promise<void> {
    const elk = new ELK()
    const graph = ElkTopologyLayout.buildElkGraph(topology, this.direction)
    const result = await elk.layout(graph)
    this._positions = {}
    this._sizes = {}
    this.flatten(result.children ?? [])
  }

  private static buildElkGraph(topology: Topology, direction: LayoutDirection): ElkNode {
    const children = topology.getElements().map(ElkTopologyLayout.toElkNode)
    return {
      id: 'root',
      layoutOptions: {
        'elk.direction': direction === 'LR' ? 'RIGHT' : 'DOWN',
        'elk.hierarchyHandling': 'INCLUDE_CHILDREN'
      },
      children,
      edges: topology.getEdges().map(edge => ({
        id: edge.id,
        sources: [edge.sourceId],
        targets: [edge.targetIds[0] ?? '']
      }))
    }
  }

  private static toElkNode(element: IGraphElement): ElkNode {
    if (element instanceof Subgraph) {
      return {
        id: element.id,
        children: element.getChildren().map(ElkTopologyLayout.toElkNode)
      }
    }
    return { id: element.id, width: NODE_WIDTH, height: NODE_HEIGHT }
  }

  private flatten(nodes: ElkNode[]): void {
    for (const node of nodes) {
      this._positions[node.id] = { x: node.x ?? 0, y: node.y ?? 0 }
      this._sizes[node.id] = { width: node.width ?? 0, height: node.height ?? 0 }
      if (node.children !== undefined) {
        this.flatten(node.children)
      }
    }
  }
}

export function serializeLayout(layout: TopologyLayout): LayoutJSON {
  if (layout instanceof AbsoluteTopologyLayout) {
    return {
      type: 'absolute',
      ...(layout.theme !== undefined ? { theme: layout.theme } : {}),
      records: Object.fromEntries(
        layout.getRecords().map((record) => {
          if (record instanceof SubgraphLayout) {
            return [record.item_id, {
              x: record.x,
              y: record.y,
              width: record.width,
              height: record.height
            }]
          }
          return [record.item_id, { x: record.x, y: record.y }]
        })
      )
    }
  }
  if (layout instanceof ElkTopologyLayout) {
    return {
      type: 'elk',
      ...(layout.theme !== undefined ? { theme: layout.theme } : {}),
      direction: layout.direction
    }
  }
  throw new Error(`Unknown layout type: ${String(layout.type)}`)
}

/** Rebuilds a layout from its JSON, keyed by element id. */
export function layoutFromJSON(json: LayoutJSON): TopologyLayout {
  if (json.type === 'elk') {
    return new ElkTopologyLayout({ theme: json.theme, direction: json.direction })
  }
  const records = Object.entries(json.records).map(([id, record]) => {
    if ('width' in record) {
      return new SubgraphLayout({
        item_id: id,
        x: record.x,
        y: record.y,
        width: record.width,
        height: record.height
      })
    }
    return new NodeLayout({ item_id: id, x: record.x, y: record.y })
  })
  return new AbsoluteTopologyLayout({ theme: json.theme, records })
}
