import { createError, defineEventHandler, getQuery } from 'h3'
import { serializeTopology } from '../../app/types/topology-zod'
import { topologyDAO } from '../dao/topology-dao'

export default defineEventHandler((event) => {
  const { id } = getQuery(event)
  const topologyId = typeof id === 'string' ? id : 't1'
  const topology = topologyDAO.findById(topologyId)
  if (topology === undefined) {
    throw createError({ statusCode: 404, statusMessage: 'Topology not found' })
  }
  return serializeTopology(topology)
})
