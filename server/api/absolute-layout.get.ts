import type { LayoutJSON } from '~/types/topology-layout'

const ABSOLUTE_LAYOUTS: Record<string, LayoutJSON> = {
  t1: {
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
}

export default defineEventHandler((event) => {
  const { id } = getQuery(event)
  const layout = typeof id === 'string' ? ABSOLUTE_LAYOUTS[id] : undefined
  if (layout === undefined) {
    throw createError({ statusCode: 404, statusMessage: 'Layout not found' })
  }
  return layout
})
