import type { LayoutJSON } from '../../app/types/topology-layout'

export interface LayoutRecord {
  topologyId: string
  layout: LayoutJSON
}

const SAMPLE_LAYOUT: LayoutRecord = {
  topologyId: 't1',
  layout: {
    type: 'absolute',
    theme: 'neutral',
    records: {
      openshift: { x: 100, y: 100, width: 300, height: 200 },
      m1: { x: 30, y: 30 },
      m2: { x: 30, y: 110 },
      c: { x: 500, y: 100 },
      d: { x: 500, y: 220 },
      e: { x: 500, y: 340 }
    }
  }
}

/** the sample layout used to seed the mock database */
export const sampleLayout: LayoutRecord = SAMPLE_LAYOUT

/**
 * In-memory mock of a layout database, backed by an array of
 * `(topologyId, layout)` records.
 */
export class LayoutDAO {
  private readonly _store: LayoutRecord[]

  constructor(seed: LayoutRecord[] = []) {
    this._store = [...seed]
  }

  public findByTopologyId(topologyId: string): LayoutJSON | undefined {
    const record = this._store.find(entry => entry.topologyId === topologyId)
    return record?.layout
  }

  public list(): LayoutRecord[] {
    return Array.from(this._store)
  }

  /** inserts a new layout or replaces an existing one for the same topology */
  public save(topologyId: string, layout: LayoutJSON): void {
    const index = this._store.findIndex(entry => entry.topologyId === topologyId)
    if (index === -1) {
      this._store.push({ topologyId, layout })
      return
    }
    this._store[index] = { topologyId, layout }
  }

  public deleteByTopologyId(topologyId: string): boolean {
    const index = this._store.findIndex(entry => entry.topologyId === topologyId)
    if (index === -1) {
      return false
    }
    this._store.splice(index, 1)
    return true
  }
}

/** shared in-memory database, seeded with the sample absolute layout */
export const layoutDAO = new LayoutDAO([sampleLayout])
