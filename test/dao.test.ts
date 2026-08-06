import { describe, expect, it } from 'vitest'
import { LayoutDAO, sampleLayout } from '../server/dao/layout-dao'
import { sampleTopology, TopologyDAO } from '../server/dao/topology-dao'
import { Node, Topology } from '../app/types/topology'
import { serializeTopology, topologySchema } from '../app/types/topology-zod'
import type { LayoutJSON } from '../app/types/topology-layout'

describe('TopologyDAO', () => {
  it('finds a seeded topology by id', () => {
    const dao = new TopologyDAO([sampleTopology])

    expect(dao.findById('t1')).toBeDefined()
    expect(dao.findById('t1')!.name).toBe('Sample topology')
    expect(dao.findById('nope')).toBeUndefined()
  })

  it('starts empty without a seed', () => {
    const dao = new TopologyDAO()

    expect(dao.list()).toHaveLength(0)
    expect(dao.findById('t1')).toBeUndefined()
  })

  it('inserts a new topology', () => {
    const dao = new TopologyDAO()
    const topology = new Topology({
      id: 't2',
      name: 'Second',
      elements: [new Node({ id: 'a', label: 'A' })],
      edges: []
    })

    dao.save(topology)

    expect(dao.findById('t2')).toBe(topology)
    expect(dao.list()).toHaveLength(1)
  })

  it('updates an existing topology with the same id', () => {
    const dao = new TopologyDAO([sampleTopology])
    const updated = topologySchema.parse({ ...serializeTopology(sampleTopology), name: 'Renamed' })

    dao.save(updated)

    expect(dao.findById('t1')!.name).toBe('Renamed')
    expect(dao.list()).toHaveLength(1)
  })

  it('deletes a topology by id', () => {
    const dao = new TopologyDAO([sampleTopology])

    expect(dao.deleteById('t1')).toBe(true)
    expect(dao.findById('t1')).toBeUndefined()
    expect(dao.deleteById('t1')).toBe(false)
  })
})

describe('LayoutDAO', () => {
  it('finds a seeded layout by topology id', () => {
    const dao = new LayoutDAO([sampleLayout])

    expect(dao.findByTopologyId('t1')).toBeDefined()
    expect(dao.findByTopologyId('t1')!.type).toBe('absolute')
    expect(dao.findByTopologyId('nope')).toBeUndefined()
  })

  it('starts empty without a seed', () => {
    const dao = new LayoutDAO()

    expect(dao.list()).toHaveLength(0)
    expect(dao.findByTopologyId('t1')).toBeUndefined()
  })

  it('inserts a new layout record', () => {
    const dao = new LayoutDAO()
    const layout: LayoutJSON = { type: 'elk', direction: 'TB' }

    dao.save('t2', layout)

    expect(dao.findByTopologyId('t2')).toEqual(layout)
    expect(dao.list()).toHaveLength(1)
  })

  it('replaces an existing layout for the same topology', () => {
    const dao = new LayoutDAO([sampleLayout])
    const replacement: LayoutJSON = { type: 'elk', theme: 'dark', direction: 'LR' }

    dao.save('t1', replacement)

    expect(dao.findByTopologyId('t1')).toEqual(replacement)
    expect(dao.list()).toHaveLength(1)
  })

  it('deletes a layout by topology id', () => {
    const dao = new LayoutDAO([sampleLayout])

    expect(dao.deleteByTopologyId('t1')).toBe(true)
    expect(dao.findByTopologyId('t1')).toBeUndefined()
    expect(dao.deleteByTopologyId('t1')).toBe(false)
  })
})
