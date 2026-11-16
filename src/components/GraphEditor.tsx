import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
  applyNodeChanges,
  useReactFlow,
  type NodeChange,
  type NodeTypes,
  type OnNodeDrag,
} from '@xyflow/react'
import { addNode, deleteNode, emptyGraph, moveNode, renameNode, type Graph, type Result } from '../graph'
import { CircleNode } from './nodes/CircleNode'
import { Header } from './Header'
import { SidePanel } from './SidePanel'
import { NODE_KIND_MIME, NODE_SIZE, isNodeKind } from './dnd'
import { syncNodes, type FlowNode } from './flowSync'
import { GraphActionsContext, type GraphActions } from './graphActions'

const nodeTypes: NodeTypes = { circle: CircleNode }
const MESSAGE_MS = 2500

interface EditorState {
  graph: Graph
  nodes: FlowNode[]
}

function pointerOf(event: MouseEvent | TouchEvent): { x: number; y: number } | null {
  if ('clientX' in event) return { x: event.clientX, y: event.clientY }
  const t = event.changedTouches[0] ?? event.touches[0]
  return t ? { x: t.clientX, y: t.clientY } : null
}

export function GraphEditor() {
  const [state, setState] = useState<EditorState>({ graph: emptyGraph(), nodes: [] })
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

  /** Apply a new graph from the model and re-sync React Flow nodes. */
  const commit = useCallback((update: (g: Graph) => Graph) => {
    setState((s) => {
      const graph = update(s.graph)
      return graph === s.graph ? s : { graph, nodes: syncNodes(graph, s.nodes) }
    })
  }, [])

  /**
   * Run a model operation that may be refused. User actions are discrete events, so
   * `state.graph` is current here. Shows the refusal message, if any.
   */
  const tryApply = useCallback(
    (op: (g: Graph) => Result<unknown>): boolean => {
      const r = op(state.graph)
      if (!r.ok) {
        setMessage(r.error)
        return false
      }
      commit(() => r.graph)
      return true
    },
    [state.graph, commit],
  )

  const isOverPanel = (event: MouseEvent | TouchEvent): boolean => {
    const p = pointerOf(event)
    const rect = panelRef.current?.getBoundingClientRect()
    if (!p || !rect) return false
    return p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom
  }

  const onNodesChange = useCallback((changes: NodeChange<FlowNode>[]) => {
    setState((s) => {
      let graph = s.graph
      for (const c of changes) {
        if (c.type === 'position' && c.position) graph = moveNode(graph, c.id, c.position)
      }
      // Removals only happen through the graph model (see onNodeDragStop); ignore them here.
      const allowed = changes.filter((c) => c.type !== 'remove' && c.type !== 'add' && c.type !== 'replace')
      return { graph, nodes: applyNodeChanges(allowed, s.nodes) }
    })
  }, [])

  const onNodeDrag: OnNodeDrag<FlowNode> = (event) => setOverPanel(isOverPanel(event))

  const onNodeDragStop: OnNodeDrag<FlowNode> = (event, node) => {
    setOverPanel(false)
    if (isOverPanel(event)) commit((g) => deleteNode(g, node.id))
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
    () => ({ renameNode: (id, label) => tryApply((g) => renameNode(g, id, label)) }),
    [tryApply],
  )

  return (
    <GraphActionsContext.Provider value={actions}>
      <div className="app">
        <Header />
        <div className="workspace">
          <SidePanel ref={panelRef} discardActive={overPanel} />
          <main className="canvas" onDragOver={onDragOver} onDrop={onDrop}>
            <ReactFlow<FlowNode>
              nodes={state.nodes}
              edges={[]}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onNodeDrag={onNodeDrag}
              onNodeDragStop={onNodeDragStop}
              deleteKeyCode={null}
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
