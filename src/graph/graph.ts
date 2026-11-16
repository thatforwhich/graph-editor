// Pure graph model and rules (SPEC §2–§4). No React, no DOM.
// All functions are immutable: they return a new Graph and never modify their input.

export type NodeKind = 'start' | 'state' | 'end'

export interface Position {
  x: number
  y: number
}

export interface GraphNode {
  id: string
  kind: NodeKind
  label: string
  position: Position
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  directed: boolean
  weighted: boolean
  /** Only meaningful when `weighted` is true. */
  weight?: number
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** Counter for internal ids; ids are never reused (unlike labels). */
  nextId: number
}

export type Result<T> = { ok: true; graph: Graph; value: T } | { ok: false; error: string }

export const MESSAGES = {
  secondStart: 'Only one start node allowed',
  secondEnd: 'Only one end node allowed',
  emptyLabel: 'Label cannot be empty',
  unknownNode: 'Node not found',
} as const

export function emptyGraph(): Graph {
  return { nodes: [], edges: [], nextId: 1 }
}

/**
 * Next auto label: `q<n>` with the smallest n >= 0 that no current node uses as its label.
 * Numbers of deleted or renamed nodes become free again.
 */
export function nextLabel(graph: Graph): string {
  const used = new Set(graph.nodes.map((n) => n.label))
  let n = 0
  while (used.has(`q${n}`)) n++
  return `q${n}`
}

/** Node kinds of which the diagram may contain at most one, with the refusal message. */
const SINGLETON_KINDS: Partial<Record<NodeKind, string>> = {
  start: MESSAGES.secondStart,
  end: MESSAGES.secondEnd,
}

export function hasNodeOfKind(graph: Graph, kind: NodeKind): boolean {
  return graph.nodes.some((n) => n.kind === kind)
}

/** Add a node of the given kind at a position. At most one start and one end node are allowed. */
export function addNode(graph: Graph, kind: NodeKind, position: Position): Result<GraphNode> {
  const singletonError = SINGLETON_KINDS[kind]
  if (singletonError && hasNodeOfKind(graph, kind)) {
    return { ok: false, error: singletonError }
  }
  const node: GraphNode = {
    id: `n${graph.nextId}`,
    kind,
    label: nextLabel(graph),
    position: { ...position },
  }
  return {
    ok: true,
    value: node,
    graph: { ...graph, nodes: [...graph.nodes, node], nextId: graph.nextId + 1 },
  }
}

/** Move a node. Edges reference nodes by id, so they follow automatically. */
export function moveNode(graph: Graph, id: string, position: Position): Graph {
  if (!graph.nodes.some((n) => n.id === id)) return graph
  return {
    ...graph,
    nodes: graph.nodes.map((n) => (n.id === id ? { ...n, position: { ...position } } : n)),
  }
}

/** Rename a node. Surrounding whitespace is trimmed; an empty label is refused. Labels need not be unique. */
export function renameNode(graph: Graph, id: string, label: string): Result<GraphNode> {
  const node = graph.nodes.find((n) => n.id === id)
  if (!node) return { ok: false, error: MESSAGES.unknownNode }
  const trimmed = label.trim()
  if (trimmed === '') return { ok: false, error: MESSAGES.emptyLabel }
  const renamed = { ...node, label: trimmed }
  return {
    ok: true,
    value: renamed,
    graph: { ...graph, nodes: graph.nodes.map((n) => (n.id === id ? renamed : n)) },
  }
}

/** Delete a node and every edge attached to it (including self-loops). Unknown ids are a no-op. */
export function deleteNode(graph: Graph, id: string): Graph {
  if (!graph.nodes.some((n) => n.id === id)) return graph
  return {
    ...graph,
    nodes: graph.nodes.filter((n) => n.id !== id),
    edges: graph.edges.filter((e) => e.source !== id && e.target !== id),
  }
}
