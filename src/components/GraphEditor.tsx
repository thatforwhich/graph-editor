import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
  ConnectionMode,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type EdgeTypes,
  type NodeChange,
  type NodeTypes,
  type OnDelete,
  type OnNodeDrag,
} from '@xyflow/react'
import {
  addNode,
  connect,
  deleteEdge,
  deleteNode,
  emptyGraph,
  reconnectEdge,
  moveNode,
  renameNode,
  setWeight,
  type Graph,
  type Result,
} from '../graph'
import { GraphEdge } from './edges/GraphEdge'
import { DEFAULT_EDGE_KIND_KEY, EDGE_KIND_OPTIONS } from './edgeKinds'
import { CircleNode } from './nodes/CircleNode'
import { Header } from './Header'
import { SidePanel } from './SidePanel'
import { NODE_KIND_MIME, NODE_SIZE, isNodeKind } from './dnd'
import { syncEdges, syncNodes, type FlowEdge, type FlowNode } from './flowSync'
import { GraphActionsContext, type GraphActions } from './graphActions'

const nodeTypes: NodeTypes = { circle: CircleNode }
const edgeTypes: EdgeTypes = { graph: GraphEdge }
const MESSAGE_MS = 2500
const DELETE_KEYS = ['Delete', 'Backspace']

interface EditorState {
  graph: Graph
  nodes: FlowNode[]
  edges: FlowEdge[]
}

/** Id of the diagram node under a screen point, if any. */
function nodeIdAt(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const node = el.closest<HTMLElement>('.react-flow__node')
    if (node?.dataset.id) return node.dataset.id
  }
  return null
}

const INITIAL_STATE: EditorState = { graph: emptyGraph(), nodes: [], edges: [] }

function pointerOf(event: MouseEvent | TouchEvent): { x: number; y: number } | null {
  if ('clientX' in event) return { x: event.clientX, y: event.clientY }
  const t = event.changedTouches[0] ?? event.touches[0]
  return t ? { x: t.clientX, y: t.clientY } : null
}

export function GraphEditor() {
  const [state, setState] = useState<EditorState>(INITIAL_STATE)
  // Latest state, updated synchronously, so several actions in one tick never see stale data.
  const stateRef = useRef(state)
  const [edgeKindKey, setEdgeKindKey] = useState(DEFAULT_EDGE_KIND_KEY)
  const [message, setMessage] = useState<string | null>(null)
  const [overPanel, setOverPanel] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const { screenToFlowPosition } = useReactFlow()

  // Auto-hide messages.
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), MESSAGE_MS)
    return () => clearTimeout(t)
  }, [message])

  const update = useCallback((f: (s: EditorState) => EditorState) => {
    const next = f(stateRef.current)
    if (next === stateRef.current) return
    stateRef.current = next
    setState(next)
  }, [])

  /** Apply a new graph from the model and re-sync React Flow nodes and edges. */
  const commit = useCallback(
    (graph: Graph) =>
      update((s) =>
        graph === s.graph
          ? s
          : { graph, nodes: syncNodes(graph, s.nodes), edges: syncEdges(graph, s.edges) },
      ),
    [update],
  )

  /** Run a model operation that may be refused; shows the refusal message, if any. */
  const tryApply = useCallback(
    (op: (g: Graph) => Result<unknown>): boolean => {
      const r = op(stateRef.current.graph)
      if (!r.ok) {
        setMessage(r.error)
        return false
      }
      commit(r.graph)
      return true
    },
    [commit],
  )

  const isPointOverPanel = useCallback((x: number, y: number): boolean => {
    const rect = panelRef.current?.getBoundingClientRect()
    if (!rect) return false
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
  }, [])

  const isOverPanel = (event: MouseEvent | TouchEvent): boolean => {
    const p = pointerOf(event)
    return p !== null && isPointOverPanel(p.x, p.y)
  }

  const onNodesChange = useCallback(
    (changes: NodeChange<FlowNode>[]) =>
      update((s) => {
        let graph = s.graph
        for (const c of changes) {
          if (c.type === 'position' && c.position) graph = moveNode(graph, c.id, c.position)
        }
        // Removals go through the graph model (onNodeDragStop, onDelete); ignore them here.
        const allowed = changes.filter(
          (c) => c.type !== 'remove' && c.type !== 'add' && c.type !== 'replace',
        )
        return { ...s, graph, nodes: applyNodeChanges(allowed, s.nodes) }
      }),
    [update],
  )

  const onEdgesChange = useCallback((changes: EdgeChange<FlowEdge>[]) => {
    // Only selection is handled by React Flow; everything else goes through the graph model.
    const allowed = changes.filter((c) => c.type === 'select')
    update((s) => ({ ...s, edges: applyEdgeChanges(allowed, s.edges) }))
  }, [update])

  const onConnect = (c: Connection) => {
    const option = EDGE_KIND_OPTIONS.find((o) => o.key === edgeKindKey) ?? EDGE_KIND_OPTIONS[0]
    tryApply((g) => connect(g, c.source, c.target, option.kind))
  }

  /** Deselect every node and edge (React Flow only does this for clicks on the canvas itself). */
  const clearSelection = useCallback(
    () =>
      update((s) =>
        s.nodes.some((n) => n.selected) || s.edges.some((e) => e.selected)
          ? {
              ...s,
              nodes: s.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)),
              edges: s.edges.map((e) => (e.selected ? { ...e, selected: false } : e)),
            }
          : s,
      ),
    [update],
  )

  // Escape deselects (except while typing in a label or weight field).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const t = e.target as HTMLElement | null
      if (t?.closest('input, textarea, [contenteditable="true"]')) return
      clearSelection()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [clearSelection])

  /** Delete/Backspace on the selection (React Flow skips this while typing in an input). */
  const onDelete: OnDelete<FlowNode, FlowEdge> = ({ nodes, edges }) => {
    let graph = stateRef.current.graph
    for (const e of edges) graph = deleteEdge(graph, e.id)
    for (const n of nodes) graph = deleteNode(graph, n.id)
    commit(graph)
  }

  const onNodeDrag: OnNodeDrag<FlowNode> = (event) => setOverPanel(isOverPanel(event))

  const onNodeDragStop: OnNodeDrag<FlowNode> = (event, node) => {
    setOverPanel(false)
    if (isOverPanel(event)) commit(deleteNode(stateRef.current.graph, node.id))
  }

  const onDragOver = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes(NODE_KIND_MIME)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  const onDrop = (e: DragEvent) => {
    const kind = e.dataTransfer.getData(NODE_KIND_MIME)
    if (!isNodeKind(kind)) return
    e.preventDefault()
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    const position = { x: p.x - NODE_SIZE / 2, y: p.y - NODE_SIZE / 2 }
    tryApply((g) => addNode(g, kind, position))
  }

  const actions = useMemo<GraphActions>(
    () => ({
      renameNode: (id, label) => tryApply((g) => renameNode(g, id, label)),
      setWeight: (edgeId, text) => tryApply((g) => setWeight(g, edgeId, text)),
      edgeEndMove: (x, y) => setOverPanel(isPointOverPanel(x, y)),
      edgeEndDrop: (edgeId, end, x, y) => {
        setOverPanel(false)
        if (isPointOverPanel(x, y)) {
          commit(deleteEdge(stateRef.current.graph, edgeId))
          return
        }
        const nodeId = nodeIdAt(x, y)
        if (nodeId) tryApply((g) => reconnectEdge(g, edgeId, end, nodeId))
      },
    }),
    [tryApply, commit, isPointOverPanel],
  )

  return (
    <GraphActionsContext.Provider value={actions}>
      <div className="app">
        {/* Clicks outside the canvas (header, side panel) also deselect. */}
        <div onClick={clearSelection}>
          <Header />
        </div>
        <div className="workspace">
          <SidePanel
            ref={panelRef}
            onClick={clearSelection}
            discardActive={overPanel}
            activeEdgeKey={edgeKindKey}
            onEdgeKindChange={setEdgeKindKey}
          />
          <main className="canvas" onDragOver={onDragOver} onDrop={onDrop}>
            <ReactFlow<FlowNode, FlowEdge>
              nodes={state.nodes}
              edges={state.edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              connectionMode={ConnectionMode.Loose}
              connectOnClick={false}
              onNodeDrag={onNodeDrag}
              onNodeDragStop={onNodeDragStop}
              deleteKeyCode={DELETE_KEYS}
              onDelete={onDelete}
              // A click on empty canvas deselects even if the mouse moves a few pixels.
              paneClickDistance={6}
              nodeClickDistance={4}
              zoomOnDoubleClick={false}
              // Auto-pan would scroll the canvas while a node is dragged over the side panel.
              autoPanOnNodeDrag={false}
            >
              <Background gap={22} size={1.6} color="#c9cfdf" />
              <Controls showInteractive={false} />
            </ReactFlow>
            {message && (
              <div className="message" role="status">
                {message}
              </div>
            )}
          </main>
        </div>
      </div>
    </GraphActionsContext.Provider>
  )
}
