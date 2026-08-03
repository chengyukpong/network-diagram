import type { FlowNode } from '~/types/flow'

export default defineEventHandler(() => {
  const nodes: FlowNode[] = [
    {
      id: 'openshift',
      type: 'subflow',
      position: { x: 20, y: 100 },
      data: { label: 'OpenShift' },
      style: { width: '280px', height: '210px' }
    },
    {
      id: 'B',
      type: 'simple',
      position: { x: 30, y: 40 },
      data: { label: 'Microservice1' },
      parentNode: 'openshift',
      extent: 'parent'
    },
    {
      id: 'm2',
      type: 'simple',
      position: { x: 30, y: 140 },
      data: { label: 'Microservice2' },
      parentNode: 'openshift',
      extent: 'parent'
    },
    { id: 'C', type: 'simple', position: { x: 560, y: 60 }, data: { label: 'SystemC' } },
    { id: 'D', type: 'simple', position: { x: 560, y: 180 }, data: { label: 'SystemD' } },
    { id: 'n1', type: 'simple', position: { x: 560, y: 300 }, data: { label: 'n1' } },
    { id: 'E', type: 'simple', position: { x: 380, y: 150 }, data: { label: 'SystemE' } }
  ]
  const edges = [
    { id: 'eB-C', source: 'B', target: 'C', zIndex: 1 },
    { id: 'eB-D', source: 'B', target: 'D', zIndex: 1 },
    { id: 'eB-n1', source: 'B', target: 'n1', zIndex: 1 },
    { id: 'eOpen-E', source: 'openshift', target: 'E', zIndex: 1 }
  ]
  return { nodes, edges }
})
