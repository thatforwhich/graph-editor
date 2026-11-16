import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import {
  BaseEdge,
  EdgeLabelRenderer,
  useInternalNode,
  useReactFlow,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react'
import type { EdgeEnd } from '../../graph'
import type { FlowEdge } from '../flowSync'
import { useGraphActions } from '../graphActions'
import { between, selfLoop, toPointer, type EdgeGeometry, type Point } from './geometry'

/** Distance of an end grip from the node outline, so it doesn't sit on top of the node. */
const GRIP_OFFSET = 12

function center(node: InternalNode): Point {
  const { x, y } = node.internals.positionAbsolute
  return { x: x + (node.measured.width ?? 0) / 2, y: y + (node.measured.height ?? 0) / 2 }
}

function radius(node: InternalNode): number {
  return Math.min(node.measured.width ?? 0, node.measured.height ?? 0) / 2
}

function gripAt(p: Point, dir: Point): Point {
  return { x: p.x + dir.x * GRIP_OFFSET, y: p.y + dir.y * GRIP_OFFSET }
}

const place = (p: Point) => ({ transform: `translate(-50%, -50%) translate(${p.x}px, ${p.y}px)` })

/**
 * Edge drawn between node circles (not handles): straight, curved (for A→B + B→A) or a self-loop.
 * Each end has a grip: drag it onto a node to reconnect, onto the side panel to delete.
 */
export function GraphEdge({ id, source, target, data, markerEnd, selected }: EdgeProps<FlowEdge>) {
  const sourceNode = useInternalNode(source)
  const targetNode = useInternalNode(target)
  const { setWeight, edgeEndMove, edgeEndDrop } = useGraphActions()
  const { screenToFlowPosition } = useReactFlow()
  const [draft, setDraft] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ end: EdgeEnd; point: Point } | null>(null)
  const dragEnd = drag?.end

  // Follow the pointer anywhere on the page while an end is dragged.
  const latest = useRef({ edgeEndMove, edgeEndDrop, screenToFlowPosition })
  useEffect(() => {
    latest.current = { edgeEndMove, edgeEndDrop, screenToFlowPosition }
  })
  useEffect(() => {
    if (!dragEnd) return
    const onMove = (e: PointerEvent) => {
      setDrag({ end: dragEnd, point: latest.current.screenToFlowPosition({ x: e.clientX, y: e.clientY }) })
      latest.current.edgeEndMove(e.clientX, e.clientY)
    }
    const onUp = (e: PointerEvent) => {
      setDrag(null)
      latest.current.edgeEndDrop(id, dragEnd, e.clientX, e.clientY)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragEnd, id])

  if (!sourceNode || !targetNode || !data) return null

  const r = radius(sourceNode)
  let geometry: EdgeGeometry
  if (drag) {
    const fixed = drag.end === 'target' ? sourceNode : targetNode
    geometry = toPointer(center(fixed), radius(fixed), drag.point, drag.end)
  } else if (source === target) {
    geometry = selfLoop(center(sourceNode), r)
  } else {
    geometry = between(center(sourceNode), center(targetNode), r, data.curved)
  }

  const startDrag = (end: EdgeEnd) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    setDrag({ end, point: screenToFlowPosition({ x: e.clientX, y: e.clientY }) })
  }

  const commit = () => {
    if (draft === null) return
    setWeight(id, draft) // on refusal the old weight is kept and a message is shown
    setDraft(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation()
    if (e.key === 'Enter') commit()
    else if (e.key === 'Escape') setDraft(null)
  }

  const grips: { end: EdgeEnd; at: Point }[] = drag
    ? [{ end: drag.end, at: drag.end === 'target' ? geometry.end : geometry.start }]
    : [
        { end: 'source', at: gripAt(geometry.start, geometry.startDir) },
        { end: 'target', at: gripAt(geometry.end, geometry.endDir) },
      ]

  return (
    <>
      <BaseEdge
        id={id}
        path={geometry.path}
        markerEnd={data.directed ? markerEnd : undefined}
        className={`graph-edge${selected || drag ? ' is-selected' : ''}`}
        interactionWidth={16}
      />
      <EdgeLabelRenderer>
        {grips.map(({ end, at }) => (
          <div
            key={end}
            className={`edge-grip nodrag nopan${selected || drag ? ' is-visible' : ''}${drag ? ' is-dragging' : ''}`}
            data-edge-end={end}
            data-edge-id={id}
            style={place(at)}
            onPointerDown={startDrag(end)}
            title="Drag onto a node to reconnect, or onto the side panel to delete"
          />
        ))}
        {data.weighted && (
          <div
            className={`edge-weight nodrag nopan${selected ? ' is-selected' : ''}`}
            style={place(geometry.label)}
            onDoubleClick={(e) => {
              e.stopPropagation()
              setDraft(String(data.weight))
            }}
            title="Double-click to edit the weight"
          >
            {draft !== null ? (
              <input
                className="edge-weight__input"
                aria-label="Edge weight"
                inputMode="numeric"
                autoFocus
                value={draft}
                size={Math.max(2, draft.length + 1)}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                onBlur={commit}
                onFocus={(e) => e.target.select()}
              />
            ) : (
              data.weight
            )}
          </div>
        )}
      </EdgeLabelRenderer>
    </>
  )
}
