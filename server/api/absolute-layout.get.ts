import { createError, defineEventHandler, getQuery } from 'h3'
import { layoutDAO } from '../dao/layout-dao'

export default defineEventHandler((event) => {
  const { id } = getQuery(event)
  const topologyId = typeof id === 'string' ? id : undefined
  const layout = topologyId !== undefined ? layoutDAO.findByTopologyId(topologyId) : undefined
  if (layout === undefined) {
    throw createError({ statusCode: 404, statusMessage: 'Layout not found' })
  }
  return layout
})
