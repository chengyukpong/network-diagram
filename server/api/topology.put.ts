import { createError, defineEventHandler, readBody, setResponseStatus } from 'h3'
import { serializeTopology, topologySchema } from '../../app/types/topology-zod'
import { topologyDAO } from '../dao/topology-dao'

export default defineEventHandler(async (event) => {
  const body = await readBody<unknown>(event)
  const parsed = topologySchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid topology' })
  }
  const topology = parsed.data
  const exists = topologyDAO.findById(topology.id) !== undefined
  topologyDAO.save(topology)
  setResponseStatus(event, exists ? 200 : 201)
  return serializeTopology(topology)
})
