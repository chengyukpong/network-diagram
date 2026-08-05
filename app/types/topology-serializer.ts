import { Edge, Node, Subgraph, Topology, type IGraphElement } from './topology'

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

export interface TopologyJSON {
  id: string
  name: string
  desc: string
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

    return new Topology({ id: json.id, name: json.name, desc: json.desc, elements: topLevel, edges })
  }

  private static serializeElement(element: IGraphElement): NodeJSON | SubgraphShellJSON {
    return element instanceof Subgraph
      ? { type: 'subgraph', label: element.label }
      : { type: 'node', label: element.label }
  }
}
