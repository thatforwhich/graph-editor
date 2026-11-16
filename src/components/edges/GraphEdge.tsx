import { useState, type KeyboardEvent } from 'react'
import { BaseEdge, EdgeLabelRenderer, useInternalNode, type EdgeProps, type InternalNode } from '@xyflow/react'
import type { FlowEdge } from '../flowSync'
import { useGraphActions } from '../graphActions'
import { between, selfLoop, type Point } from './geometry'

function center(node: InternalNode): Point {
  const { x, y } = node.internals.positionAbsolute
  return { x: x + (node.measured.width ?? 0) / 2, y: y + (node.measured.height ?? 0) / 2 }
}

function radius(node: InternalNode): number {
  return Math.min(node.measured.width ?? 0, node.measured.height ?? 0) / 2
}

/** Edge drawn between node circles (not handles): straight, curved (for A→B + B→A) or a self-loop. */
export function GraphEdge({ id, source, target, data, markerEnd, selected }: EdgeProps<FlowEdge>) {
  const sourceNode = useInternalNode(source)
  const targetNode = useInternalNode(target)
  const { setWeight } = useGraphActions()
  const [draft, setDraft] = useState<string | null>(null)

  if (!sourceNode || !targetNode || !data) return null

  const r = radius(sourceNode)
  const geometry =
    source === target
      ? selfLoop(center(sourceNode), r)
      : between(center(sourceNode), center(targetNode), r, data.curved)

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

  return (
    <>
      <BaseEdge
        id={id}
        path={geometry.path}
        markerEnd={data.directed ? markerEnd : undefined}
        className={selected ? 'graph-edge is-selected' : 'graph-edge'}
        interactionWidth={16}
      />
      {data.weighted && (
        <EdgeLabelRenderer>
          <div
            className={`edge-weight nodrag nopan${selected ? ' is-selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${geometry.label.x}px, ${geometry.label.y}px)` }}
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
        </EdgeLabelRenderer>
      )}
    </>
  )
}
