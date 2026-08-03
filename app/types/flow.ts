// 对应 Java 的 public class FlowNodeDTO
export interface FlowNode {
  id: string
  position: { x: number, y: number }
  data: { label: string }
  type?: string // 可选属性，相当于 Java 的 @Nullable
  parentNode?: string // 父节点 id，用于子图（subgraph）嵌套
  style?: Record<string, string | number>
  extent?: 'parent' // 限制子节点只能在其父节点内移动
}

// 对应 Java 的 public class FlowEdgeDTO
export interface FlowEdge {
  id: string
  source: string
  target: string
  zIndex?: number // 边层级，用于让边显示在子图（subgraph）之上
}

// 对应 Java 的 public class TopologyResponseVO
export interface TopologyData {
  nodes: FlowNode[]
  edges: FlowEdge[]
}
