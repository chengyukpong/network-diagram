import { Edge, Node, Subgraph, Topology } from '~/types/topology'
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
    elements: [openshift, c, d, e],
    edges: [
      new Edge({ source: m1, label: 'hello', targets: c }),
      new Edge({ source: 'm1', targets: [d, m2] }),
      new Edge({ source: openshift, targets: e })
    ]
  })

  return new TopologySerializer().toJSON(topology)
})
