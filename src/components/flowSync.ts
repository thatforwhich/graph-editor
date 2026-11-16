import type { Node } from '@xyflow/react'
import type { Graph, NodeKind } from '../graph'

export type CircleNodeData = { label: string; kind: NodeKind }
export type FlowNode = Node<CircleNodeData, 'circle'>

/**
 * Build React Flow nodes from the graph model, keeping React Flow's own UI state
 * (measured size, selection, dragging) from the previous nodes.
 */
export function syncNodes(graph: Graph, previous: FlowNode[]): FlowNode[] {
  const byId = new Map(previous.map((n) => [n.id, n]))
  return graph.nodes.map((n) => {
    const prev = byId.get(n.id)
    return {
      ...prev,
      id: n.id,
      type: 'circle',
      position: n.position,
      data: { label: n.label, kind: n.kind },
    }
  })
}
