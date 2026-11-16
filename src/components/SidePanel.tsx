import { forwardRef, type DragEvent } from 'react'
import { NODE_KINDS, NODE_KIND_MIME } from './dnd'
import { EDGE_KIND_OPTIONS, type EdgeKindOption } from './edgeKinds'
import type { NodeKind } from '../graph'

interface SidePanelProps {
  /** True while something from the canvas is dragged over the panel. */
  discardActive: boolean
  activeEdgeKey: string
  onEdgeKindChange: (key: string) => void
  /** Clicks anywhere on the panel (deselects the diagram selection). */
  onClick?: () => void
}

function EdgePreview({ option }: { option: EdgeKindOption }) {
  const { directed, weighted } = option.kind
  return (
    <svg className="edge-preview" width="36" height="20" viewBox="0 0 44 22" aria-hidden="true">
      <line x1="3" y1="15" x2={directed ? 34 : 41} y2="15" />
      {directed && <polygon points="33,10.5 41,15 33,19.5" />}
      {weighted && (
        <text x="22" y="9" textAnchor="middle">
          w
        </text>
      )}
    </svg>
  )
}

function onDragStart(e: DragEvent<HTMLDivElement>, kind: NodeKind) {
  e.dataTransfer.setData(NODE_KIND_MIME, kind)
  e.dataTransfer.effectAllowed = 'copy'
}

export const SidePanel = forwardRef<HTMLElement, SidePanelProps>(function SidePanel(
  { discardActive, activeEdgeKey, onEdgeKindChange, onClick },
  ref,
) {
  return (
    <aside
      ref={ref}
      className={`side-panel${discardActive ? ' side-panel--discard' : ''}`}
      aria-label="Side panel"
      onClick={onClick}
    >
      <div className="side-panel__scroll">
        <section>
          <h2>Nodes</h2>
          <div className="palette">
            {NODE_KINDS.map(({ kind, title, note }) => (
              <div
                key={kind}
                className={`palette-item palette-item--${kind}`}
                draggable
                onDragStart={(e) => onDragStart(e, kind)}
                title={`Drag onto the canvas to add a ${title} node`}
              >
                <span className={`palette-icon palette-icon--${kind}`} aria-hidden="true" />
                <span className="palette-item__title">{title}</span>
                {note && <span className="palette-item__note">{note}</span>}
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>Edges</h2>
          <div className="edge-picker" role="radiogroup" aria-label="Edge type">
            {EDGE_KIND_OPTIONS.map((option) => (
              <label
                key={option.key}
                className={`edge-option${option.key === activeEdgeKey ? ' is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="edge-kind"
                  value={option.key}
                  checked={option.key === activeEdgeKey}
                  onChange={() => onEdgeKindChange(option.key)}
                />
                <EdgePreview option={option} />
                <span>{option.title}</span>
              </label>
            ))}
          </div>
        </section>
        <p className="side-panel__hint">
          Drag from a node&apos;s dot to another node (or the same one) to connect. Drag a node, or the
          end of an edge, here to delete it.
        </p>
      </div>
      {discardActive && (
        <div className="discard-overlay">
          <span>Drop to delete</span>
        </div>
      )}
    </aside>
  )
})
