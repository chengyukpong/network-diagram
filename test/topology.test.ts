import { describe, expect, it } from 'vitest'
import { Node, Subgraph, Topology } from '../app/types/topology'
import { rawTopologySchema, serializeTopology, topologySchema } from '../app/types/topology-zod'
import { nestedTopology, specTopology } from './fixtures'

describe('rawTopologySchema', () => {
  it('accepts a fully-referenced topology', () => {
    expect(rawTopologySchema.safeParse(specTopology).success).toBe(true)
  })

  it('rejects a node id containing a dash', () => {
    const bad = {
      ...specTopology,
      elements: { ...specTopology.elements, 'm-1': { type: 'node', label: 'M' } }
    }

    const result = rawTopologySchema.safeParse(bad)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some(issue => issue.message === 'Invalid element id "m-1": must not contain "-"')).toBe(true)
    }
  })

  it('rejects an unknown subgraph child id', () => {
    const bad = {
      ...specTopology,
      subgraphs: { openshift: { children: ['m1', 'ghost'] } }
    }

    const result = rawTopologySchema.safeParse(bad)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some(issue => issue.message === 'Unknown child id "ghost" in subgraph "openshift"')).toBe(true)
    }
  })

  it('rejects an unknown edge source', () => {
    const bad = {
      ...specTopology,
      edges: { ...specTopology.edges, 'x-c': { source: 'ghost', targets: 'c' } }
    }

    expect(rawTopologySchema.safeParse(bad).success).toBe(false)
  })
})

describe('TopologySchema transform', () => {
  it('instantiates classes with wired children and edge references', () => {
    const topology = topologySchema.parse(specTopology)

    expect(topology).toBeInstanceOf(Topology)
    expect(topology.lookup.m1).toBeInstanceOf(Node)
    expect(topology.lookup.openshift).toBeInstanceOf(Subgraph)
    expect(Object.keys(topology.lookup)).toHaveLength(6)
    expect(topology.nodes.map(node => node.id)).toEqual(['m1', 'm2', 'c', 'd', 'e'])
    expect(topology.subgraphs.map(subgraph => subgraph.id)).toEqual(['openshift'])
    expect(topology.subgraphs[0]!.children.map(child => child.id)).toEqual(['m1', 'm2'])
    expect(topology.edges).toHaveLength(4)
    expect(topology.edges[0]!.id).toBe('m1-c')
    expect(topology.edges[0]!.source.id).toBe('m1')
    expect(topology.edges[0]!.targets.map(target => target.id)).toEqual(['c'])
    expect(topology.edges[0]!.label).toBe('hello')
    expect(topology.edges[3]!.source.id).toBe('openshift')
  })

  it('round-trips through serializeTopology', () => {
    const topology = topologySchema.parse(specTopology)

    expect(serializeTopology(topology)).toEqual(specTopology)
  })
})

describe('runtime classes', () => {
  it('defaults node and subgraph labels to their ids', () => {
    expect(new Node({ id: 'x' }).label).toBe('x')
    expect(new Subgraph({ id: 'group' }).label).toBe('group')
  })

  it('builds lookup, nodes and subgraphs from nested elements', () => {
    const x = new Node({ id: 'x', label: 'X' })
    const inner = new Subgraph({ id: 'inner', children: [x] })
    const outer = new Subgraph({ id: 'outer', children: [inner] })

    const topology = new Topology({ id: 't', name: 'T', elements: [outer], edges: [] })

    expect(topology.lookup.outer).toBe(outer)
    expect(topology.lookup.inner).toBe(inner)
    expect(topology.lookup.x).toBe(x)
    expect(topology.subgraphs).toEqual([outer, inner])
    expect(topology.nodes).toEqual([x])
  })
})

describe('Topology methods', () => {
  const topology = topologySchema.parse(specTopology)

  it('getNode returns nodes by id', () => {
    expect(topology.getNode('m1')!.label).toBe('Microservice1')
    expect(topology.getNode('openshift')).toBeUndefined()
    expect(topology.getNode('ghost')).toBeUndefined()
  })

  it('getElementCount counts all elements', () => {
    expect(topology.getElementCount()).toBe(6)
  })

  it('getEdges yields one pair per target with ids and labels', () => {
    expect(topology.getEdges()).toEqual([
      { id: 'm1-c', source: 'm1', label: 'hello', target: 'c' },
      { id: 'm1-d', source: 'm1', target: 'd' },
      { id: 'm1-m2', source: 'm1', target: 'm2' },
      { id: 'openshift-e', source: 'openshift', target: 'e' }
    ])
  })

  it('flattenElements walks top-level subgraphs then nodes in pre-order', () => {
    expect(topology.flattenElements().map(element => element.id)).toEqual([
      'openshift', 'm1', 'm2', 'c', 'd', 'e'
    ])
    expect(topologySchema.parse(nestedTopology).flattenElements().map(element => element.id)).toEqual([
      'outer', 'inner', 'x', 'y', 'z'
    ])
  })

  it('buildParentMap maps children to their innermost parent', () => {
    const parents = topologySchema.parse(nestedTopology).buildParentMap()

    expect(parents.get('x')).toBe('inner')
    expect(parents.get('inner')).toBe('outer')
    expect(parents.get('y')).toBe('outer')
    expect(parents.has('z')).toBe(false)
  })

  it('updateNodeLabel mutates the node in place', () => {
    const updated = topologySchema.parse(specTopology)

    updated.updateNodeLabel('m1', 'Renamed')

    expect(updated.getNode('m1')!.label).toBe('Renamed')
    expect(updated.lookup.m1!.label).toBe('Renamed')
    expect(updated.id).toBe('t1')
  })

  it('updateNodeLabel is a no-op for unknown ids', () => {
    const updated = topologySchema.parse(specTopology)

    updated.updateNodeLabel('ghost', 'X')

    expect(updated.getNode('m1')!.label).toBe('Microservice1')
  })
})
