import { Edge, Node, Subgraph, Topology, type IGraphElement } from './topology'
import {
  AbsoluteTopologyLayout,
  ElkTopologyLayout,
  NodeLayout,
  SubgraphLayout,
  type LayoutDirection,
  type TopologyLayout
} from './topology-layout'

export interface NodeJSON {
  type: 'node'
  label: string
}

export interface SubgraphShellJSON {
  type: 'subgraph'
  label: string
}

export interface EdgeJSON {
  source: string
  targets: string
  label?: string
}

export interface SubgraphJSON {
  children: string[]
}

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

export interface TopologyJSON {
  id: string
  name: string
  desc: string
  layout: LayoutJSON
  elements: Record<string, NodeJSON | SubgraphShellJSON>
  subgraphs: Record<string, SubgraphJSON>
  edges: Record<string, EdgeJSON>
}

export class TopologySerializer {
  public toJSON(topology: Topology): TopologyJSON {
    return {
      id: topology.id,
      name: topology.name,
      desc: topology.desc,
      layout: TopologySerializer.serializeLayout(topology.layout),
      elements: Object.fromEntries(
        topology.getFlattenedElements().map(element => [
          element.id,
          TopologySerializer.serializeElement(element)
        ])
      ),
      subgraphs: Object.fromEntries(
        topology
          .getFlattenedElements()
          .filter((element): element is Subgraph => element instanceof Subgraph)
          .map(subgraph => [
            subgraph.id,
            { children: subgraph.getChildren().map(child => child.id) }
          ])
      ),
      edges: Object.fromEntries(
        topology.getEdges().map(edge => [
          edge.id,
          {
            source: edge.sourceId,
            targets: edge.targetIds[0] ?? '',
            ...(edge.label !== undefined ? { label: edge.label } : {})
          }
        ])
      )
    }
  }

  public fromJSON(json: TopologyJSON): Topology {
    const elements = new Map<string, IGraphElement>()

    for (const [id, element] of Object.entries(json.elements)) {
      if (element.type === 'node') {
        elements.set(id, new Node({ id, label: element.label }))
      }
    }

    const subgraphs = new Map<string, Subgraph>()
    for (const id of Object.keys(json.subgraphs)) {
      const shell = json.elements[id]
      const created = shell !== undefined && shell.type === 'subgraph'
        ? new Subgraph({ id, label: shell.label })
        : new Subgraph({ id })
      subgraphs.set(id, created)
      elements.set(id, created)
    }

    for (const id of Object.keys(json.subgraphs)) {
      const created = subgraphs.get(id)!
      for (const childId of json.subgraphs[id]!.children) {
        const child = elements.get(childId)
        if (child === undefined) {
          throw new Error(`Unknown child id "${childId}" in subgraph "${id}"`)
        }
        created.addChild(child)
      }
    }

    const childIds = new Set(Object.values(json.subgraphs).flatMap(s => s.children))
    const topLevel = Object.entries(json.elements)
      .filter(([id]) => !childIds.has(id))
      .map(([id]) => {
        const element = elements.get(id)
        if (element === undefined) {
          throw new Error(`Unknown element id "${id}"`)
        }
        return element
      })

    const edges = Object.entries(json.edges).map(([id, edge]) =>
      new Edge({
        id,
        source: edge.source,
        targets: edge.targets,
        ...(edge.label !== undefined ? { label: edge.label } : {})
      })
    )

    const layout = TopologySerializer.deserializeLayout(json.layout, elements)

    return new Topology({
      id: json.id,
      name: json.name,
      desc: json.desc,
      layout,
      elements: topLevel,
      edges
    })
  }

  private static serializeLayout(layout: TopologyLayout): LayoutJSON {
    if (layout instanceof AbsoluteTopologyLayout) {
      return {
        type: 'absolute',
        ...(layout.theme !== undefined ? { theme: layout.theme } : {}),
        records: Object.fromEntries(
          layout.getRecords().map((record) => {
            if (record instanceof SubgraphLayout) {
              return [record.subgraph.id, {
                x: record.x,
                y: record.y,
                width: record.width,
                height: record.height
              }]
            }
            return [record.node.id, { x: record.x, y: record.y }]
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

  private static deserializeLayout(
    json: LayoutJSON,
    elements: Map<string, IGraphElement>
  ): TopologyLayout {
    if (json.type === 'elk') {
      return new ElkTopologyLayout({ theme: json.theme, direction: json.direction })
    }
    const records = Object.entries(json.records).map(([id, record]) => {
      const element = elements.get(id)
      if (element === undefined) {
        throw new Error(`Unknown layout record id "${id}"`)
      }
      if ('width' in record) {
        if (!(element instanceof Subgraph)) {
          throw new Error(`Layout record "${id}" with size is not a subgraph`)
        }
        return new SubgraphLayout({
          subgraph: element,
          x: record.x,
          y: record.y,
          width: record.width,
          height: record.height
        })
      }
      if (!(element instanceof Node)) {
        throw new Error(`Layout record "${id}" is not a node`)
      }
      return new NodeLayout({ node: element, x: record.x, y: record.y })
    })
    return new AbsoluteTopologyLayout({ theme: json.theme, records })
  }

  private static serializeElement(element: IGraphElement): NodeJSON | SubgraphShellJSON {
    return element instanceof Subgraph
      ? { type: 'subgraph', label: element.label }
      : { type: 'node', label: element.label }
  }
}
