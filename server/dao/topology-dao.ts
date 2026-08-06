import { Edge, Node, Subgraph, Topology } from '../../app/types/topology'

/** the sample topology used to seed the mock database */
export const sampleTopology: Topology = (() => {
  const m1 = new Node({ id: 'm1', label: 'Microservice1' })
  const m2 = new Node({ id: 'm2', label: 'Microservice2' })
  const c = new Node({ id: 'c', label: 'System c' })
  const d = new Node({ id: 'd', label: 'System d' })
  const e = new Node({ id: 'e', label: 'System e' })
  const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })

  return new Topology({
    id: 't1',
    name: 'Sample topology',
    desc: 'The sample from mermaid above',
    elements: [openshift, c, d, e],
    edges: [
      new Edge({ id: 'm1-c', source: m1, label: 'hello', targets: [c] }),
      new Edge({ id: 'm1-d', source: m1, targets: [d] }),
      new Edge({ id: 'm1-m2', source: m1, targets: [m2] }),
      new Edge({ id: 'openshift-e', source: openshift, targets: [e] })
    ]
  })
})()

/**
 * In-memory mock of a topology database, backed by an array of runtime
 * Topology instances.
 */
export class TopologyDAO {
  private readonly _store: Topology[]

  constructor(seed: Topology[] = []) {
    this._store = [...seed]
  }

  public findById(id: string): Topology | undefined {
    return this._store.find(topology => topology.id === id)
  }

  public list(): Topology[] {
    return Array.from(this._store)
  }

  /** inserts a new topology or updates an existing one with the same id */
  public save(topology: Topology): void {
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
