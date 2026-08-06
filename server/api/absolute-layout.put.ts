import { createError, defineEventHandler, getQuery, readBody, setResponseStatus } from 'h3'
import { layoutDAO } from '../dao/layout-dao'
import { layoutSchema, type LayoutJSON } from '../../app/types/topology-layout'

export default defineEventHandler(async (event) => {
  const { id } = getQuery(event)
  const topologyId = typeof id === 'string' ? id : undefined
  if (topologyId === undefined) {
    throw createError({ statusCode: 400, statusMessage: 'Missing topology id' })
  }
  const body = await readBody<unknown>(event)
  const parsed = layoutSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid layout' })
  }
  const layout: LayoutJSON = parsed.data
  const exists = layoutDAO.findByTopologyId(topologyId) !== undefined
  layoutDAO.save(topologyId, layout)
  setResponseStatus(event, exists ? 200 : 201)
  return layout
})
