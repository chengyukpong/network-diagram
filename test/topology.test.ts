import { describe, expect, it } from 'vitest'
import { TopologySerializer, type TopologyJSON } from '../app/types/topology-serializer'
import {
  AbsoluteTopologyLayout,
  NodeLayout,
  SubgraphLayout
} from '../app/types/topology-layout'
import { Edge, Node, Subgraph, Topology } from '../app/types/topology'

describe('Node', () => {
  it('stores id and label', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    expect(m1.id).toBe('m1')
    expect(m1.label).toBe('Microservice1')
    expect(m1.type).toBe('node')
  })
})

describe('Subgraph', () => {
  it('defaults label to id', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const openshift = new Subgraph({ id: 'Openshift', children: [m1, m2] })

    expect(openshift.id).toBe('Openshift')
    expect(openshift.label).toBe('Openshift')
    expect(openshift.type).toBe('subgraph')
    expect(openshift.getChildren()).toEqual([m1, m2])
  })

  it('accepts an explicit label', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })

    expect(openshift.id).toBe('openshift')
    expect(openshift.label).toBe('OpenShift')
    expect(openshift.getChildren()).toEqual([m1, m2])
  })

  it('looks up children by id', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const openshift = new Subgraph({ id: 'Openshift', children: [m1, m2] })

    expect(openshift.getChildById('m1')).toBe(m1)
    expect(openshift.getChildById('nope')).toBeUndefined()
    expect(openshift.hasChild('m2')).toBe(true)
    expect(openshift.hasChild('nope')).toBe(false)
  })

  it('adds children dynamically', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const openshift = new Subgraph({ id: 'Openshift' })

    openshift.addChild(m1)
    expect(openshift.hasChild('m1')).toBe(true)
    expect(openshift.getChildren()).toEqual([m1])
  })
})

describe('Edge', () => {
  it('supports a single target', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const c = new Node({ id: 'c', label: 'System c' })

    const edge = new Edge({ source: m1, targets: c })
    expect(edge.sourceId).toBe('m1')
    expect(edge.label).toBeUndefined()
    expect(edge.targetIds).toEqual(['c'])
  })

  it('supports a label with a single target', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const c = new Node({ id: 'c', label: 'System c' })

    const edge = new Edge({ source: m1, label: 'hello', targets: c })
    expect(edge.sourceId).toBe('m1')
    expect(edge.label).toBe('hello')
    expect(edge.targetIds).toEqual(['c'])
  })

  it('supports multiple targets with a string source', () => {
    const d = new Node({ id: 'd', label: 'System d' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })

    const edge = new Edge({ source: 'm1', targets: [d, m2] })
    expect(edge.sourceId).toBe('m1')
    expect(edge.targetIds).toEqual(['d', 'm2'])
  })

  it('keeps a stable id', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const c = new Node({ id: 'c', label: 'System c' })

    const edge = new Edge({ source: m1, targets: c })
    expect(edge.id).toBe('m1-c')
  })

  it('uses an explicit id when provided', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const c = new Node({ id: 'c', label: 'System c' })

    const edge = new Edge({ id: 'x', source: m1, label: 'hello', targets: [c] })
    expect(edge.id).toBe('x')
    expect(edge.sourceId).toBe('m1')
    expect(edge.label).toBe('hello')
    expect(edge.targetIds).toEqual(['c'])
  })
})

describe('Topology', () => {
  function buildSpecTopology() {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const c = new Node({ id: 'c', label: 'System c' })
    const d = new Node({ id: 'd', label: 'System d' })
    const e = new Node({ id: 'e', label: 'System e' })
    const openshift = new Subgraph({ id: 'Openshift', children: [m1, m2] })

    const topology = new Topology({
      name: 'Spec',
      elements: [openshift, c, d, e],
      edges: [
        new Edge({ source: m1, label: 'hello', targets: c }),
        new Edge({ source: 'm1', targets: [d, m2] }),
        new Edge({ source: openshift, targets: e })
      ]
    })

    return { m1, m2, openshift, c, d, e, topology }
  }

  it('stores id, name and desc', () => {
    const topology = new Topology({ id: 't1', name: 'Sample', desc: 'A sample' })

    expect(topology.id).toBe('t1')
    expect(topology.name).toBe('Sample')
    expect(topology.desc).toBe('A sample')
  })

  it('generates a uuid id and defaults desc when omitted', () => {
    const topology = new Topology({ name: 'Sample' })

    expect(topology.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(topology.desc).toBe('')
  })

  it('exposes elements and resolves them by id', () => {
    const { openshift, c, d, e, topology } = buildSpecTopology()

    expect(topology.getElements()).toEqual([openshift, c, d, e])
    expect(topology.getElementById('c')).toBe(c)
    expect(topology.getElementById('nope')).toBeUndefined()
  })

  it('flattens all elements in pre-order', () => {
    const { m1, m2, c, d, e, openshift, topology } = buildSpecTopology()

    expect(topology.getFlattenedElements()).toEqual([openshift, m1, m2, c, d, e])
  })

  it('flattens nested subgraphs in pre-order', () => {
    const x = new Node({ id: 'x', label: 'X' })
    const inner = new Subgraph({ id: 'inner', label: 'Inner', children: [x] })
    const y = new Node({ id: 'y', label: 'Y' })
    const outer = new Subgraph({ id: 'outer', label: 'Outer', children: [inner, y] })
    const z = new Node({ id: 'z', label: 'Z' })
    const topology = new Topology({ name: 'Nested', elements: [outer, z], edges: [] })

    expect(topology.getFlattenedElements()).toEqual([outer, inner, x, y, z])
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

    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const c = new Node({ id: 'c', label: 'System c' })
    const bad = new Topology({
      name: 'Bad',
      elements: [m1, c],
      edges: [new Edge({ source: m1, targets: c }), new Edge({ source: m1, targets: 'ghost' })]
    })
    expect(bad.isValid()).toBe(false)
  })
})

describe('TopologySerializer', () => {
  const serializer = new TopologySerializer()

  function buildSpecTopology() {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const c = new Node({ id: 'c', label: 'System c' })
    const d = new Node({ id: 'd', label: 'System d' })
    const e = new Node({ id: 'e', label: 'System e' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })

    return new Topology({
      id: 't1',
      name: 'Spec',
      desc: 'The spec sample',
      layout: new AbsoluteTopologyLayout({
        theme: 'neutral',
        records: [
          new NodeLayout({ node: m1, x: 300, y: 300 }),
          new NodeLayout({ node: m2, x: 200, y: 200 }),
          new SubgraphLayout({ subgraph: openshift, x: 100, y: 100, width: 300, height: 200 })
        ]
      }),
      elements: [openshift, c, d, e],
      edges: [
        new Edge({ source: m1, label: 'hello', targets: c }),
        new Edge({ source: 'm1', targets: [d, m2] }),
        new Edge({ source: openshift, targets: e })
      ]
    })
  }

  it('serializes the spec topology to the spec JSON shape', () => {
    const json = serializer.toJSON(buildSpecTopology())

    expect(json).toEqual({
      id: 't1',
      name: 'Spec',
      desc: 'The spec sample',
      layout: {
        type: 'absolute',
        theme: 'neutral',
        records: {
          m1: { x: 300, y: 300 },
          m2: { x: 200, y: 200 },
          openshift: { x: 100, y: 100, width: 300, height: 200 }
        }
      },
      elements: {
        m1: { type: 'node', label: 'Microservice1' },
        m2: { type: 'node', label: 'Microservice2' },
        c: { type: 'node', label: 'System c' },
        d: { type: 'node', label: 'System d' },
        e: { type: 'node', label: 'System e' },
        openshift: { type: 'subgraph', label: 'OpenShift' }
      },
      subgraphs: {
        openshift: { children: ['m1', 'm2'] }
      },
      edges: {
        'm1-c': { source: 'm1', label: 'hello', targets: 'c' },
        'm1-d': { source: 'm1', targets: 'd' },
        'm1-m2': { source: 'm1', targets: 'm2' },
        'openshift-e': { source: 'openshift', targets: 'e' }
      }
    })
  })

  it('round-trips toJSON -> fromJSON -> toJSON unchanged', () => {
    const original = buildSpecTopology()

    const restored = serializer.fromJSON(serializer.toJSON(original))

    expect(serializer.toJSON(restored)).toEqual(serializer.toJSON(original))
  })

  it('restores id, name and desc from JSON', () => {
    const original = new Topology({ id: 't1', name: 'Spec', desc: 'The spec sample' })

    const restored = serializer.fromJSON(serializer.toJSON(original))

    expect(restored.id).toBe('t1')
    expect(restored.name).toBe('Spec')
    expect(restored.desc).toBe('The spec sample')
  })

  it('round-trips nested subgraphs', () => {
    const x = new Node({ id: 'x', label: 'X' })
    const inner = new Subgraph({ id: 'inner', label: 'Inner', children: [x] })
    const y = new Node({ id: 'y', label: 'Y' })
    const outer = new Subgraph({ id: 'outer', label: 'Outer', children: [inner, y] })
    const z = new Node({ id: 'z', label: 'Z' })
    const topology = new Topology({ name: 'Nested', elements: [outer, z], edges: [new Edge({ source: outer, targets: z })] })

    const restored = serializer.fromJSON(serializer.toJSON(topology))

    expect(serializer.toJSON(restored)).toEqual(serializer.toJSON(topology))
    expect(serializer.toJSON(restored).subgraphs).toEqual({
      inner: { children: ['x'] },
      outer: { children: ['inner', 'y'] }
    })
  })

  it('throws when fromJSON references an unknown child id', () => {
    const json: TopologyJSON = {
      id: 't1',
      name: 'Bad',
      desc: '',
      layout: { type: 'elk', direction: 'LR' },
      elements: { a: { type: 'node', label: 'A' } },
      subgraphs: { s: { children: ['ghost'] } },
      edges: {}
    }

    expect(() => serializer.fromJSON(json)).toThrow()
  })
})
