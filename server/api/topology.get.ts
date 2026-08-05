import { Edge, Node, Subgraph, Topology } from '~/types/topology'
import {
  AbsoluteTopologyLayout,
  NodeLayout,
  SubgraphLayout
} from '~/types/topology-layout'
import { TopologySerializer } from '~/types/topology-serializer'

export default defineEventHandler(() => {
  const m1 = new Node({ id: 'm1', label: 'Microservice1' })
  const m2 = new Node({ id: 'm2', label: 'Microservice2' })
  const c = new Node({ id: 'c', label: 'System c' })
  const d = new Node({ id: 'd', label: 'System d' })
  const e = new Node({ id: 'e', label: 'System e' })
  const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })

  const topology = new Topology({
    id: 't1',
    name: 'Sample topology',
    desc: 'The sample from mermaid above',
    layout: new AbsoluteTopologyLayout({
      theme: 'neutral',
      records: [
        new SubgraphLayout({ subgraph: openshift, x: 100, y: 100, width: 300, height: 200 }),
        new NodeLayout({ node: m1, x: 30, y: 30 }),
        new NodeLayout({ node: m2, x: 30, y: 110 }),
        new NodeLayout({ node: c, x: 500, y: 100 }),
        new NodeLayout({ node: d, x: 500, y: 220 }),
        new NodeLayout({ node: e, x: 500, y: 340 })
      ]
    }),
    elements: [openshift, c, d, e],
    edges: [
      new Edge({ source: m1, label: 'hello', targets: c }),
      new Edge({ source: 'm1', targets: [d, m2] }),
      new Edge({ source: openshift, targets: e })
    ]
  })

  return new TopologySerializer().toJSON(topology)
})
