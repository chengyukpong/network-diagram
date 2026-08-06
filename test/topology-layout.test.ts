import { describe, expect, it } from 'vitest'
import { computeElkLayout } from '../app/types/topology-layout'
import { topologySchema } from '../app/types/topology-zod'
import { nestedTopology, specTopology } from './fixtures'

describe('computeElkLayout', () => {
  it('computes LR positions: sources left of targets', async () => {
    const topology = topologySchema.parse(specTopology)
    const { positions } = await computeElkLayout(topology, 'LR')

    expect(positions.m1!.x).toBeLessThan(positions.c!.x)
    expect(positions.openshift!.x).toBeLessThan(positions.e!.x)
    expect(positions.m2).toBeDefined()
  })

  it('computes TB positions: sources above targets', async () => {
    const topology = topologySchema.parse(specTopology)
    const { positions } = await computeElkLayout(topology, 'TB')

    expect(positions.m1!.y).toBeLessThan(positions.c!.y)
  })

  it('nests subgraph children with parent-relative positions and sizes the parent', async () => {
    const topology = topologySchema.parse(nestedTopology)
    const { positions, sizes } = await computeElkLayout(topology)

    const xPos = positions.x!
    const outerSize = sizes.outer!
    expect(xPos.x).toBeGreaterThanOrEqual(0)
    expect(xPos.y).toBeGreaterThanOrEqual(0)
    expect(xPos.x).toBeLessThan(outerSize.width)
    expect(xPos.y).toBeLessThan(outerSize.height)
    expect(positions.inner!.x).toBeGreaterThanOrEqual(0)
  })
})
