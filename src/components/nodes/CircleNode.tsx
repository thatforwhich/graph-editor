import { useState, type KeyboardEvent } from 'react'
import type { NodeProps } from '@xyflow/react'
import type { FlowNode } from '../flowSync'
import { useGraphActions } from '../graphActions'

/** Start (circle + incoming arrow), State (circle) and End (double circle) nodes. */
export function CircleNode({ id, data, selected }: NodeProps<FlowNode>) {
  const { renameNode } = useGraphActions()
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null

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
