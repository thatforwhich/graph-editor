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

/** The four edge types of SPEC §3. */
export interface EdgeKind {
  directed: boolean
  weighted: boolean
}

export interface GraphEdge extends EdgeKind {
  id: string
  source: string
  target: string
  /** Integer weight; present only when `weighted` is true. */
  weight?: number
}

/** Weight given to new weighted edges. */
export const DEFAULT_WEIGHT = 1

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
  unknownEdge: 'Edge not found',
  alreadyConnected: 'These nodes are already connected',
  invalidWeight: 'Weight must be a whole number, e.g. 3 or -2',
  notWeighted: 'This edge has no weight',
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

// ---------- Edges ----------

/**
 * Whether an edge from `source` to `target` of the given direction would be a parallel edge
 * (SPEC §3). `ignoreEdgeId` excludes an edge from the check (used when reconnecting it).
 *
 * - Directed: at most one edge per ordered pair; A→B and B→A may coexist.
 * - Undirected: blocks, and is blocked by, any other edge between the same two nodes.
 * Self-loops follow the same rules with A = B.
 */
export function wouldBeParallel(
  graph: Graph,
  source: string,
  target: string,
  directed: boolean,
  ignoreEdgeId?: string,
): boolean {
  return graph.edges.some((e) => {
    if (e.id === ignoreEdgeId) return false
    const samePair =
      (e.source === source && e.target === target) || (e.source === target && e.target === source)
    if (!samePair) return false
    if (!directed || !e.directed) return true
    return e.source === source && e.target === target
  })
}

/** Connect two nodes (or a node to itself) with an edge of the given kind. */
export function connect(graph: Graph, source: string, target: string, kind: EdgeKind): Result<GraphEdge> {
  const ids = new Set(graph.nodes.map((n) => n.id))
  if (!ids.has(source) || !ids.has(target)) return { ok: false, error: MESSAGES.unknownNode }
  if (wouldBeParallel(graph, source, target, kind.directed)) {
    return { ok: false, error: MESSAGES.alreadyConnected }
  }
  const edge: GraphEdge = {
    id: `e${graph.nextId}`,
    source,
    target,
    directed: kind.directed,
    weighted: kind.weighted,
    ...(kind.weighted ? { weight: DEFAULT_WEIGHT } : {}),
  }
  return {
    ok: true,
    value: edge,
    graph: { ...graph, edges: [...graph.edges, edge], nextId: graph.nextId + 1 },
  }
}

const INTEGER = /^-?\d+$/

/**
 * Parse a weight typed by the user: an optional minus sign followed by digits, surrounding
 * spaces trimmed. Everything else (decimals, `+3`, `1,5`, `--2`, empty, text) is refused.
 */
export function parseWeight(text: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = text.trim()
  if (!INTEGER.test(trimmed)) return { ok: false, error: MESSAGES.invalidWeight }
  const value = Number(trimmed)
  if (!Number.isSafeInteger(value)) return { ok: false, error: MESSAGES.invalidWeight }
  return { ok: true, value: value === 0 ? 0 : value } // normalize -0
}

/** Set a weighted edge's weight from user text. Invalid text is refused and the old weight kept. */
export function setWeight(graph: Graph, edgeId: string, text: string): Result<GraphEdge> {
  const edge = graph.edges.find((e) => e.id === edgeId)
  if (!edge) return { ok: false, error: MESSAGES.unknownEdge }
  if (!edge.weighted) return { ok: false, error: MESSAGES.notWeighted }
  const parsed = parseWeight(text)
  if (!parsed.ok) return parsed
  const updated = { ...edge, weight: parsed.value }
  return {
    ok: true,
    value: updated,
    graph: { ...graph, edges: graph.edges.map((e) => (e.id === edgeId ? updated : e)) },
  }
}

/** Delete an edge. Unknown ids are a no-op. */
export function deleteEdge(graph: Graph, edgeId: string): Graph {
  if (!graph.edges.some((e) => e.id === edgeId)) return graph
  return { ...graph, edges: graph.edges.filter((e) => e.id !== edgeId) }
}

export type EdgeEnd = 'source' | 'target'

/**
 * Move one end of an edge to another node (or to the other end's node, making a self-loop).
 * The edge keeps its id, type and weight. The parallel-edge rule applies, ignoring the edge itself.
 * Dropping the end back on the node it already had is a no-op.
 */
export function reconnectEdge(graph: Graph, edgeId: string, end: EdgeEnd, nodeId: string): Result<GraphEdge> {
  const edge = graph.edges.find((e) => e.id === edgeId)
  if (!edge) return { ok: false, error: MESSAGES.unknownEdge }
  if (!graph.nodes.some((n) => n.id === nodeId)) return { ok: false, error: MESSAGES.unknownNode }
  if (edge[end] === nodeId) return { ok: true, value: edge, graph }
  const moved = { ...edge, [end]: nodeId }
  if (wouldBeParallel(graph, moved.source, moved.target, moved.directed, edge.id)) {
    return { ok: false, error: MESSAGES.alreadyConnected }
  }
  return {
    ok: true,
    value: moved,
    graph: { ...graph, edges: graph.edges.map((e) => (e.id === edgeId ? moved : e)) },
  }
}
