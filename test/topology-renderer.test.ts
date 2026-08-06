import { describe, expect, it } from 'vitest'
import { toVueFlow } from '../app/types/topology-renderer'
import { topologySchema } from '../app/types/topology-zod'
import { specAbsoluteLayout, specTopology } from './fixtures'

const specInstance = topologySchema.parse(specTopology)

describe('toVueFlow', () => {
  it('maps elements to nodes with types, positions and parent links', async () => {
    const { nodes } = await toVueFlow(specInstance, specAbsoluteLayout)

    const byId = new Map(nodes.map(node => [node.id, node]))
    expect(byId.get('openshift')).toMatchObject({
      type: 'subflow',
      position: { x: 100, y: 100 },
      style: { width: '300px', height: '200px' }
    })
    expect(byId.get('m1')).toMatchObject({
      type: 'simple',
      position: { x: 30, y: 30 },
      parentNode: 'openshift',
      extent: 'parent'
    })
    expect(byId.get('m2')).toMatchObject({ parentNode: 'openshift' })
    expect(byId.get('c')).toMatchObject({ type: 'simple', data: { label: 'System c' } })
  })

  it('maps edges with labels', async () => {
    const { edges } = await toVueFlow(specInstance, specAbsoluteLayout)

    expect(edges).toEqual([
      { id: 'm1-c', source: 'm1', label: 'hello', target: 'c', zIndex: 1 },
      { id: 'm1-d', source: 'm1', target: 'd', zIndex: 1 },
      { id: 'm1-m2', source: 'm1', target: 'm2', zIndex: 1 },
      { id: 'openshift-e', source: 'openshift', target: 'e', zIndex: 1 }
    ])
  })

  it('applies the ELK layout', async () => {
    const { nodes } = await toVueFlow(specInstance, { type: 'elk', direction: 'LR' })

    const byId = new Map(nodes.map(node => [node.id, node]))
    expect(byId.get('m1')!.position).not.toEqual({ x: 0, y: 0 })
    expect(byId.get('openshift')!.style).toBeDefined()
  })
})
