import { describe, expect, it } from 'vitest'
import { Edge, Node, Subgraph, Topology } from '../app/types/topology'

describe('Node', () => {
  it('stores id and label', () => {
    const m1 = new Node('m1', 'Microservice1')
    expect(m1.id).toBe('m1')
    expect(m1.label).toBe('Microservice1')
    expect(m1.type).toBe('node')
  })
})

describe('Subgraph', () => {
  it('defaults label to id when children are passed as second arg', () => {
    const m1 = new Node('m1', 'Microservice1')
    const m2 = new Node('m2', 'Microservice2')
    const openshift = new Subgraph('Openshift', [m1, m2])

    expect(openshift.id).toBe('Openshift')
    expect(openshift.label).toBe('Openshift')
    expect(openshift.type).toBe('subgraph')
    expect(openshift.getChildren()).toEqual([m1, m2])
  })

  it('accepts an explicit label', () => {
    const m1 = new Node('m1', 'Microservice1')
    const m2 = new Node('m2', 'Microservice2')
    const openshift = new Subgraph('openshift', 'OpenShift', [m1, m2])

    expect(openshift.id).toBe('openshift')
    expect(openshift.label).toBe('OpenShift')
    expect(openshift.getChildren()).toEqual([m1, m2])
  })

  it('looks up children by id', () => {
    const m1 = new Node('m1', 'Microservice1')
    const m2 = new Node('m2', 'Microservice2')
    const openshift = new Subgraph('Openshift', [m1, m2])

    expect(openshift.getChildById('m1')).toBe(m1)
    expect(openshift.getChildById('nope')).toBeUndefined()
    expect(openshift.hasChild('m2')).toBe(true)
    expect(openshift.hasChild('nope')).toBe(false)
  })

  it('adds children dynamically', () => {
    const m1 = new Node('m1', 'Microservice1')
    const openshift = new Subgraph('Openshift')

    openshift.addChild(m1)
    expect(openshift.hasChild('m1')).toBe(true)
    expect(openshift.getChildren()).toEqual([m1])
  })
})

describe('Edge', () => {
  it('supports the (source, label, target) form', () => {
    const m1 = new Node('m1', 'Microservice1')
    const c = new Node('c', 'System c')

    const edge = new Edge(m1, 'hello', c)
    expect(edge.sourceId).toBe('m1')
    expect(edge.label).toBe('hello')
    expect(edge.targetIds).toEqual(['c'])
  })

  it('supports the (source, target) form', () => {
    const openshift = new Subgraph('Openshift')
    const e = new Node('e', 'System e')

    const edge = new Edge(openshift, e)
    expect(edge.sourceId).toBe('Openshift')
    expect(edge.label).toBeUndefined()
    expect(edge.targetIds).toEqual(['e'])
  })

  it('supports multi-target (source, targets) form with a string source', () => {
    const d = new Node('d', 'System d')
    const m2 = new Node('m2', 'Microservice2')

    const edge = new Edge('m1', [d, m2])
    expect(edge.sourceId).toBe('m1')
    expect(edge.targetIds).toEqual(['d', 'm2'])
  })

  it('keeps a stable id', () => {
    const m1 = new Node('m1', 'Microservice1')
    const c = new Node('c', 'System c')

    const edge = new Edge(m1, 'hello', c)
    expect(edge.id).toBeTruthy()
  })
})

describe('Topology', () => {
  function buildSpecTopology() {
    const m1 = new Node('m1', 'Microservice1')
    const m2 = new Node('m2', 'Microservice2')
    const c = new Node('c', 'System c')
    const d = new Node('d', 'System d')
    const e = new Node('e', 'System e')
    const openshift = new Subgraph('Openshift', [m1, m2])

    const topology = new Topology(
      [openshift, c, d, e],
      [
        new Edge(m1, 'hello', c),
        new Edge('m1', [d, m2]),
        new Edge(openshift, e)
      ]
    )

    return { openshift, c, d, e, topology }
  }

  it('exposes elements and resolves them by id', () => {
    const { openshift, c, d, e, topology } = buildSpecTopology()

    expect(topology.getElements()).toEqual([openshift, c, d, e])
    expect(topology.getElementById('c')).toBe(c)
    expect(topology.getElementById('nope')).toBeUndefined()
  })

  it('partitions nodes and subgraphs', () => {
    const { openshift, c, d, e, topology } = buildSpecTopology()

    expect(topology.getNodes()).toEqual([c, d, e])
    expect(topology.getSubgraphs()).toEqual([openshift])
  })

  it('flattens multi-target edges into one edge per target', () => {
    const { topology } = buildSpecTopology()

    const edges = topology.getEdges()
    expect(edges).toHaveLength(4)
    expect(edges.map(edge => edge.sourceId)).toEqual(['m1', 'm1', 'm1', 'Openshift'])
    expect(edges.map(edge => edge.targetIds[0])).toEqual(['c', 'd', 'm2', 'e'])
    expect(edges[0].label).toBe('hello')
    expect(new Set(edges.map(edge => edge.id)).size).toBe(4)
  })

  it('returns the edges touching an element', () => {
    const { topology } = buildSpecTopology()

    expect(topology.getEdgesOf('m1')).toHaveLength(3)
    expect(topology.getEdgesOf('e')).toHaveLength(1)
    expect(topology.getEdgesOf('nope')).toHaveLength(0)
  })

  it('validates that every edge endpoint exists', () => {
    const { topology } = buildSpecTopology()
    expect(topology.isValid()).toBe(true)

    const m1 = new Node('m1', 'Microservice1')
    const c = new Node('c', 'System c')
    const bad = new Topology(
      [m1, c],
      [new Edge(m1, c), new Edge(m1, 'ghost')]
    )
    expect(bad.isValid()).toBe(false)
  })
})
