import { MarkerType, type Edge, type Node } from '@xyflow/react'
import type { Graph, GraphEdge, NodeKind } from '../graph'

export type CircleNodeData = { label: string; kind: NodeKind }
export type FlowNode = Node<CircleNodeData, 'circle'>

export type GraphEdgeData = {
  directed: boolean
  weighted: boolean
  weight?: number
  /** Drawn curved because the reverse directed edge also exists. */
  curved: boolean
}
export type FlowEdge = Edge<GraphEdgeData, 'graph'>

const EDGE_COLOR = '#4a5068'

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

function hasReverse(graph: Graph, e: GraphEdge): boolean {
  return (
    e.directed &&
    e.source !== e.target &&
    graph.edges.some((o) => o.directed && o.source === e.target && o.target === e.source)
  )
}

/** Build React Flow edges from the graph model, keeping selection from the previous edges. */
export function syncEdges(graph: Graph, previous: FlowEdge[]): FlowEdge[] {
  const byId = new Map(previous.map((e) => [e.id, e]))
  return graph.edges.map((e) => ({
    id: e.id,
    type: 'graph',
    source: e.source,
    target: e.target,
    selected: byId.get(e.id)?.selected ?? false,
    markerEnd: e.directed
      ? { type: MarkerType.ArrowClosed, color: EDGE_COLOR, width: 16, height: 16 }
      : undefined,
    data: { directed: e.directed, weighted: e.weighted, weight: e.weight, curved: hasReverse(graph, e) },
  }))
}
