import { Edge, Node, Subgraph, Topology } from '../../app/types/topology'
import { TopologySerializer, type TopologyJSON } from '../../app/types/topology-serializer'

function buildSampleTopology(): TopologyJSON {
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
}

/** the sample topology used to seed the mock database */
export const sampleTopology: TopologyJSON = buildSampleTopology()

/**
 * In-memory mock of a topology database, backed by an array of serialized
 * topologies (as a real database would store them).
 */
export class TopologyDAO {
  private readonly _store: TopologyJSON[]

  constructor(seed: TopologyJSON[] = []) {
    this._store = [...seed]
  }

  public findById(id: string): TopologyJSON | undefined {
    return this._store.find(topology => topology.id === id)
  }

  public list(): TopologyJSON[] {
    return Array.from(this._store)
  }

  /** inserts a new topology or updates an existing one with the same id */
  public save(topology: TopologyJSON): void {
    const index = this._store.findIndex(entry => entry.id === topology.id)
    if (index === -1) {
      this._store.push(topology)
      return
    }
    this._store[index] = topology
  }

  public deleteById(id: string): boolean {
    const index = this._store.findIndex(entry => entry.id === id)
    if (index === -1) {
      return false
    }
    this._store.splice(index, 1)
    return true
  }
}

/** shared in-memory database, seeded with the sample topology */
export const topologyDAO = new TopologyDAO([sampleTopology])
