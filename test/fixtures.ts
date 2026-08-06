import type { RawTopology } from '../app/types/topology-zod'
import type { LayoutJSON } from '../app/types/topology-layout'

/** the spec topology from specs/Topology.md, in its canonical raw JSON shape */
export const specTopology: RawTopology = {
  id: 't1',
  name: 'Sample topology',
  desc: 'The sample from mermaid above',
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
}

/** nested-subgraph topology: outer -> inner -> x, plus y and z */
export const nestedTopology: RawTopology = {
  id: 't2',
  name: 'Nested',
  desc: '',
  elements: {
    x: { type: 'node', label: 'X' },
    y: { type: 'node', label: 'Y' },
    z: { type: 'node', label: 'Z' },
    inner: { type: 'subgraph', label: 'Inner' },
    outer: { type: 'subgraph', label: 'Outer' }
  },
  subgraphs: {
    inner: { children: ['x'] },
    outer: { children: ['inner', 'y'] }
  },
  edges: {
    'outer-z': { source: 'outer', targets: 'z' }
  }
}

/** the sample absolute layout from server/dao/layout-dao.ts */
export const specAbsoluteLayout: LayoutJSON = {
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
