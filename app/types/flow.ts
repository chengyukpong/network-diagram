// 对应 Java 的 public class FlowNodeDTO
export interface FlowNode {
  id: string
  position: { x: number; y: number }
  data: { label: string }
  type?: string // 可选属性，相当于 Java 的 @Nullable
}

// 对应 Java 的 public class FlowEdgeDTO
export interface FlowEdge {
  id: string
  source: string
  target: string
}

// 对应 Java 的 public class TopologyResponseVO
export interface TopologyData {
  nodes: FlowNode[]
  edges: FlowEdge[]
}
