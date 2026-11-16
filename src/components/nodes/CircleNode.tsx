import { useState, type KeyboardEvent } from 'react'
import { Handle, Position, useConnection, type NodeProps } from '@xyflow/react'
import type { FlowNode } from '../flowSync'
import { useGraphActions } from '../graphActions'

const HANDLE_POSITIONS = [Position.Top, Position.Right, Position.Bottom, Position.Left]

/** Start (circle + incoming arrow), State (circle) and End (double circle) nodes. */
export function CircleNode({ id, data, selected }: NodeProps<FlowNode>) {
  const { renameNode } = useGraphActions()
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null
  // While an edge is being drawn, the whole node becomes a drop target (incl. itself, for self-loops).
  const connecting = useConnection((c) => c.inProgress)

  const commit = () => {
    if (draft === null) return
    renameNode(id, draft) // on refusal the old label is kept and a message is shown
    setDraft(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation()
    if (e.key === 'Enter') commit()
    else if (e.key === 'Escape') setDraft(null)
  }

  return (
    <div
      className={`circle-node circle-node--${data.kind}${selected ? ' is-selected' : ''}`}
      data-testid={`node-${data.label}`}
      onDoubleClick={(e) => {
        e.stopPropagation()
        setDraft(data.label)
      }}
    >
      {data.kind === 'start' && (
        <svg className="start-arrow" width="30" height="12" viewBox="0 0 30 12" aria-hidden="true">
          <line x1="0" y1="6" x2="22" y2="6" />
          <polygon points="20,1 29,6 20,11" />
        </svg>
      )}
      {HANDLE_POSITIONS.map((position) => (
        <Handle key={position} type="source" position={position} id={position} className="node-handle" />
      ))}
      <Handle
        type="target"
        position={Position.Top}
        id="target"
        className={`node-target${connecting ? ' is-active' : ''}`}
        isConnectableStart={false}
      />
      <div className="circle-node__circle">
        {editing ? (
          <input
            className="circle-node__input nodrag"
            aria-label="Node label"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={commit}
            onFocus={(e) => e.target.select()}
          />
        ) : (
          <span className="circle-node__label" title={data.label}>
            {data.label}
          </span>
        )}
      </div>
    </div>
  )
}
