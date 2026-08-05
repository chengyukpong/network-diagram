import { describe, expect, it } from 'vitest'
import {
  AbsoluteTopologyLayout,
  NodeLayout,
  SubgraphLayout
} from '../app/types/topology-layout'
import { toVueFlow } from '../app/types/topology-renderer'
import { Edge, Node, Subgraph, Topology } from '../app/types/topology'

function buildSpecTopology(layout: AbsoluteTopologyLayout) {
  const m1 = new Node({ id: 'm1', label: 'Microservice1' })
  const m2 = new Node({ id: 'm2', label: 'Microservice2' })
  const c = new Node({ id: 'c', label: 'System c' })
  const d = new Node({ id: 'd', label: 'System d' })
  const e = new Node({ id: 'e', label: 'System e' })
  const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })

  return new Topology({
    name: 'Spec',
    layout,
    elements: [openshift, c, d, e],
    edges: [
      new Edge({ source: m1, label: 'hello', targets: c }),
      new Edge({ source: 'm1', targets: [d, m2] }),
      new Edge({ source: openshift, targets: e })
    ]
  })
}

describe('toVueFlow', () => {
  it('maps elements to nodes with types, positions and parent links', async () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })
    const layout = new AbsoluteTopologyLayout({
      records: [
        new SubgraphLayout({ subgraph: openshift, x: 100, y: 100, width: 300, height: 200 }),
        new NodeLayout({ node: m1, x: 30, y: 30 }),
        new NodeLayout({ node: m2, x: 30, y: 110 })
      ]
    })
    const c = new Node({ id: 'c', label: 'System c' })
    const topology = new Topology({ name: 'Spec', layout, elements: [openshift, c] })

    const { nodes } = await toVueFlow(topology)

    const byId = new Map(nodes.map(node => [node.id, node]))
    expect(byId.get('openshift')).toMatchObject({
      type: 'subflow',
      position: { x: 100, y: 100 },
      style: { width: '300px', height: '200px' }
    })
    expect(byId.get('m1')).toMatchObject({
      type: 'simple',
      position: { x: 30, y: 30 },
      parentNode: 'openshift',
      extent: 'parent'
    })
    expect(byId.get('m2')).toMatchObject({ parentNode: 'openshift' })
    expect(byId.get('c')).toMatchObject({ type: 'simple', data: { label: 'System c' } })
  })

  it('maps edges with labels', async () => {
    const topology = buildSpecTopology(new AbsoluteTopologyLayout({ records: [] }))

    const { edges } = await toVueFlow(topology)

    expect(edges).toHaveLength(4)
    expect(edges[0]).toEqual({ id: 'm1-c', source: 'm1', label: 'hello', target: 'c' })
    expect(edges[1]).toEqual({ id: 'm1-d', source: 'm1', target: 'd' })
    expect(edges[3]).toEqual({ id: 'openshift-e', source: 'openshift', target: 'e' })
  })

  it('applies the ELK layout when the topology uses one', async () => {
    const topology = buildSpecTopology(new AbsoluteTopologyLayout({ records: [] }))
    const elked = new Topology({
      name: 'Spec',
      elements: topology.getElements(),
      edges: topology.getEdges()
    })

    const { nodes } = await toVueFlow(elked)

    const byId = new Map(nodes.map(node => [node.id, node]))
    expect(byId.get('m1')!.position).not.toEqual({ x: 0, y: 0 })
    expect(byId.get('openshift')!.style).toBeDefined()
  })
})
