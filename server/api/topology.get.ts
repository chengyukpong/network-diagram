import type {FlowNode} from "~/types/flow";

export default defineEventHandler(() => {
  const nodes: FlowNode[] = [
    { id: '1', position: { x: 100, y: 150 }, data: { label: '核心交换机' } },
    { id: '2', position: { x: 400, y: 100 }, data: { label: '防火墙' } },
    { id: '3', position: { x: 700, y: 200 }, data: { label: 'Web服务器' } },
    { id: '4', position: { x: 400, y: 300 }, data: { label: '数据库' } },
  ]
  const edges = [
    { id: 'e1-2', source: '1', target: '2' },
    { id: 'e2-3', source: '2', target: '3' },
    { id: 'e2-4', source: '2', target: '4' },
  ]
  return { nodes, edges }
})
