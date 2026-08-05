import { describe, expect, it } from 'vitest'
import {
  AbsoluteTopologyLayout,
  ElkTopologyLayout,
  layoutFromJSON,
  NodeLayout,
  serializeLayout,
  SubgraphLayout
} from '../app/types/topology-layout'
import { Edge, Node, Subgraph, Topology, type IGraphElement } from '../app/types/topology'

describe('AbsoluteTopologyLayout', () => {
  it('returns positions and sizes from its records', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift' })

    const layout = new AbsoluteTopologyLayout({
      theme: 'neutral',
      records: [
        new NodeLayout({ node: m1, x: 300, y: 300 }),
        new SubgraphLayout({ subgraph: openshift, x: 100, y: 100, width: 300, height: 200 })
      ]
    })

    expect(layout.type).toBe('absolute')
    expect(layout.theme).toBe('neutral')
    expect(layout.getPosition('m1')).toEqual({ x: 300, y: 300 })
    expect(layout.getPosition('openshift')).toEqual({ x: 100, y: 100 })
    expect(layout.getSize('openshift')).toEqual({ width: 300, height: 200 })
    expect(layout.getSize('m1')).toBeUndefined()
    expect(layout.getPosition('nope')).toBeUndefined()
  })

  it('apply is a no-op', async () => {
    const layout = new AbsoluteTopologyLayout({ records: [] })
    const topology = new Topology({ name: 'T' })

    await expect(layout.apply(topology)).resolves.toBeUndefined()
  })
})

describe('ElkTopologyLayout', () => {
  function buildSpecTopology() {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const c = new Node({ id: 'c', label: 'System c' })
    const d = new Node({ id: 'd', label: 'System d' })
    const e = new Node({ id: 'e', label: 'System e' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })

    return new Topology({
      name: 'Spec',
      elements: [openshift, c, d, e],
      edges: [
        new Edge({ source: m1, label: 'hello', targets: c }),
        new Edge({ source: 'm1', targets: [d, m2] }),
        new Edge({ source: openshift, targets: e })
      ]
    })
  }

  it('computes LR positions: sources left of targets', async () => {
    const layout = new ElkTopologyLayout({ direction: 'LR' })
    const topology = buildSpecTopology()

    await layout.apply(topology)

    expect(layout.getPosition('m1')).toBeDefined()
    expect(layout.getPosition('m1')!.x).toBeLessThan(layout.getPosition('c')!.x)
    expect(layout.getPosition('openshift')!.x).toBeLessThan(layout.getPosition('e')!.x)
    expect(layout.getPosition('m2')).toBeDefined()
  })

  it('computes TB positions: sources above targets', async () => {
    const layout = new ElkTopologyLayout({ direction: 'TB' })
    const topology = buildSpecTopology()

    await layout.apply(topology)

    expect(layout.getPosition('m1')!.y).toBeLessThan(layout.getPosition('c')!.y)
  })

  it('nests subgraph children with parent-relative positions and sizes the parent', async () => {
    const x = new Node({ id: 'x', label: 'X' })
    const inner = new Subgraph({ id: 'inner', label: 'Inner', children: [x] })
    const y = new Node({ id: 'y', label: 'Y' })
    const outer = new Subgraph({ id: 'outer', label: 'Outer', children: [inner, y] })
    const z = new Node({ id: 'z', label: 'Z' })
    const topology = new Topology({ name: 'Nested', elements: [outer, z] })

    const layout = new ElkTopologyLayout()
    await layout.apply(topology)

    const innerPos = layout.getPosition('inner')!
    const xPos = layout.getPosition('x')!
    const outerSize = layout.getSize('outer')!
    expect(xPos.x).toBeGreaterThanOrEqual(0)
    expect(xPos.y).toBeGreaterThanOrEqual(0)
    expect(xPos.x).toBeLessThan(outerSize.width)
    expect(xPos.y).toBeLessThan(outerSize.height)
    expect(innerPos.x).toBeGreaterThanOrEqual(0)
  })

  it('defaults to LR direction', () => {
    const layout = new ElkTopologyLayout()
    expect(layout.direction).toBe('LR')
  })
})

describe('serializeLayout', () => {
  it('serializes an absolute layout to id-keyed records', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift' })
    const layout = new AbsoluteTopologyLayout({
      theme: 'neutral',
      records: [
        new NodeLayout({ node: m1, x: 300, y: 300 }),
        new SubgraphLayout({ subgraph: openshift, x: 100, y: 100, width: 300, height: 200 })
      ]
    })

    expect(serializeLayout(layout)).toEqual({
      type: 'absolute',
      theme: 'neutral',
      records: {
        m1: { x: 300, y: 300 },
        openshift: { x: 100, y: 100, width: 300, height: 200 }
      }
    })
  })

  it('serializes an elk layout with its direction', () => {
    const layout = new ElkTopologyLayout({ theme: 'dark', direction: 'TB' })

    expect(serializeLayout(layout)).toEqual({
      type: 'elk',
      theme: 'dark',
      direction: 'TB'
    })
  })
})

describe('layoutFromJSON', () => {
  it('reconstructs an absolute layout resolving records by element id', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const m2 = new Node({ id: 'm2', label: 'Microservice2' })
    const openshift = new Subgraph({ id: 'openshift', label: 'OpenShift', children: [m1, m2] })
    const elementById = new Map([m1, m2, openshift].map(element => [element.id, element]))

    const layout = layoutFromJSON({
      type: 'absolute',
      theme: 'neutral',
      records: {
        m1: { x: 300, y: 300 },
        openshift: { x: 100, y: 100, width: 300, height: 200 }
      }
    }, elementById)

    expect(layout).toBeInstanceOf(AbsoluteTopologyLayout)
    expect(layout.getPosition('m1')).toEqual({ x: 300, y: 300 })
    expect(layout.getSize('openshift')).toEqual({ width: 300, height: 200 })
  })

  it('reconstructs an elk layout', () => {
    const layout = layoutFromJSON({ type: 'elk', theme: 'dark', direction: 'TB' }, new Map())

    expect(layout).toBeInstanceOf(ElkTopologyLayout)
    expect(layout.type).toBe('elk')
  })

  it('throws on an unknown record id', () => {
    const elementById = new Map<string, IGraphElement>()

    expect(() => layoutFromJSON({
      type: 'absolute',
      records: { ghost: { x: 1, y: 1 } }
    }, elementById)).toThrow(/Unknown layout record id "ghost"/)
  })

  it('throws when a sized record targets a node', () => {
    const m1 = new Node({ id: 'm1', label: 'Microservice1' })
    const elementById = new Map([['m1', m1]])

    expect(() => layoutFromJSON({
      type: 'absolute',
      records: { m1: { x: 1, y: 1, width: 100, height: 50 } }
    }, elementById)).toThrow(/is not a subgraph/)
  })
})
