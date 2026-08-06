import { afterEach, describe, expect, it } from 'vitest'
import { createApp, toWebHandler, type EventHandler } from 'h3'
import topologyPut from '../server/api/topology.put'
import absoluteLayoutPut from '../server/api/absolute-layout.put'
import topologyGet from '../server/api/topology.get'
import absoluteLayoutGet from '../server/api/absolute-layout.get'
import { topologyDAO } from '../server/dao/topology-dao'
import { layoutDAO } from '../server/dao/layout-dao'
import type { Topology } from '../app/types/topology'
import type { RawTopology } from '../app/types/topology-zod'
import { serializeTopology } from '../app/types/topology-zod'
import type { LayoutJSON } from '../app/types/topology-layout'
import { specAbsoluteLayout, specTopology } from './fixtures'

function makeWebHandler(handler: EventHandler): ReturnType<typeof toWebHandler> {
  const app = createApp()
  app.use(handler)
  return toWebHandler(app)
}

async function put(web: ReturnType<typeof toWebHandler>, url: string, body: unknown): Promise<Response> {
  return web(new Request(url, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }))
}

const createdIds: string[] = []

afterEach(() => {
  for (const id of createdIds) {
    topologyDAO.deleteById(id)
    layoutDAO.deleteByTopologyId(id)
  }
  createdIds.length = 0
})

function trackTopologyId(id: string): void {
  createdIds.push(id)
}

describe('PUT /api/topology', () => {
  const web = makeWebHandler(topologyPut)

  it('creates a new topology with status 201 and stores it', async () => {
    const body: RawTopology = {
      id: 'put-topology-new',
      name: 'Put New',
      desc: '',
      elements: { a: { type: 'node', label: 'A' } },
      subgraphs: {},
      edges: {}
    }
    trackTopologyId(body.id)

    const res = await put(web, 'http://localhost/api/topology', body)

    expect(res.status).toBe(201)
    await expect(res.json()).resolves.toEqual(body)
    expect(serializeTopology(topologyDAO.findById(body.id) as Topology)).toEqual(body)
  })

  it('updates an existing topology with status 200', async () => {
    const first: RawTopology = {
      id: 'put-topology-update',
      name: 'First',
      desc: '',
      elements: { a: { type: 'node', label: 'A' } },
      subgraphs: {},
      edges: {}
    }
    trackTopologyId(first.id)
    const updated: RawTopology = { ...first, name: 'Second' }

    await expect(put(web, 'http://localhost/api/topology', first)).resolves.toHaveProperty('status', 201)
    const res = await put(web, 'http://localhost/api/topology', updated)

    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual(updated)
    expect(topologyDAO.findById(first.id)!.name).toBe('Second')
    expect(topologyDAO.list().filter(entry => entry.id === first.id)).toHaveLength(1)
  })

  it('rejects an invalid topology with status 400', async () => {
    const body: RawTopology = {
      id: 'put-topology-bad',
      name: 'Bad',
      desc: '',
      elements: { a: { type: 'node', label: 'A' } },
      subgraphs: { s: { children: ['ghost'] } },
      edges: {}
    }
    trackTopologyId(body.id)

    const res = await put(web, 'http://localhost/api/topology', body)

    expect(res.status).toBe(400)
    expect(topologyDAO.findById(body.id)).toBeUndefined()
  })

  it('rejects a non-object body with status 400', async () => {
    const res = await put(web, 'http://localhost/api/topology', null)

    expect(res.status).toBe(400)
  })
})

describe('PUT/GET round trip', () => {
  const putWeb = makeWebHandler(topologyPut)
  const getWeb = makeWebHandler(topologyGet)

  it('PUT then GET returns the same topology', async () => {
    const body = { ...specTopology, id: 'round-trip-topology' }
    trackTopologyId(body.id)

    const putRes = await put(putWeb, 'http://localhost/api/topology', body)
    const getRes = await getWeb(new Request('http://localhost/api/topology?id=round-trip-topology'))

    expect(putRes.status).toBe(201)
    expect(getRes.status).toBe(200)
    await expect(getRes.json()).resolves.toEqual(body)
  })
})

describe('PUT /api/absolute-layout', () => {
  const web = makeWebHandler(absoluteLayoutPut)

  it('creates a new layout with status 201 and stores it', async () => {
    const body: LayoutJSON = {
      type: 'absolute',
      records: { a: { x: 10, y: 20 } }
    }
    trackTopologyId('put-layout-new')

    const res = await put(web, 'http://localhost/api/absolute-layout?id=put-layout-new', body)

    expect(res.status).toBe(201)
    await expect(res.json()).resolves.toEqual(body)
    expect(layoutDAO.findByTopologyId('put-layout-new')).toEqual(body)
  })

  it('replaces an existing layout with status 200', async () => {
    const first: LayoutJSON = {
      type: 'absolute',
      records: { a: { x: 10, y: 20 } }
    }
    const updated: LayoutJSON = {
      type: 'elk',
      theme: 'dark',
      direction: 'TB'
    }
    trackTopologyId('put-layout-replace')

    await expect(
      put(web, 'http://localhost/api/absolute-layout?id=put-layout-replace', first)
    ).resolves.toHaveProperty('status', 201)
    const res = await put(web, 'http://localhost/api/absolute-layout?id=put-layout-replace', updated)

    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual(updated)
    expect(layoutDAO.findByTopologyId('put-layout-replace')).toEqual(updated)
    expect(layoutDAO.list().filter(entry => entry.topologyId === 'put-layout-replace')).toHaveLength(1)
  })

  it('rejects a missing id with status 400', async () => {
    const res = await put(web, 'http://localhost/api/absolute-layout', {
      type: 'absolute',
      records: {}
    })

    expect(res.status).toBe(400)
  })

  it('rejects an invalid layout with status 400', async () => {
    trackTopologyId('put-layout-bad')

    const res = await put(web, 'http://localhost/api/absolute-layout?id=put-layout-bad', {
      type: 'bogus'
    })

    expect(res.status).toBe(400)
    expect(layoutDAO.findByTopologyId('put-layout-bad')).toBeUndefined()
  })

  it('rejects an unknown layout key with status 400', async () => {
    const res = await put(web, 'http://localhost/api/absolute-layout?id=put-layout-typo', {
      type: 'absolute',
      records: {},
      typo: 1
    })

    expect(res.status).toBe(400)
  })
})

describe('PUT/GET layout round trip', () => {
  const putWeb = makeWebHandler(absoluteLayoutPut)
  const getWeb = makeWebHandler(absoluteLayoutGet)

  it('PUT then GET returns the same layout', async () => {
    const body = { ...specAbsoluteLayout, type: 'absolute' } as LayoutJSON
    trackTopologyId('round-trip-layout')

    const putRes = await put(putWeb, 'http://localhost/api/absolute-layout?id=round-trip-layout', body)
    const getRes = await getWeb(new Request('http://localhost/api/absolute-layout?id=round-trip-layout'))

    expect(putRes.status).toBe(201)
    expect(getRes.status).toBe(200)
    await expect(getRes.json()).resolves.toEqual(body)
  })
})
