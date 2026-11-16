import { forwardRef, type DragEvent } from 'react'
import { NODE_KINDS, NODE_KIND_MIME } from './dnd'
import type { NodeKind } from '../graph'

interface SidePanelProps {
  /** True while something from the canvas is dragged over the panel. */
  discardActive: boolean
}

function onDragStart(e: DragEvent<HTMLDivElement>, kind: NodeKind) {
  e.dataTransfer.setData(NODE_KIND_MIME, kind)
  e.dataTransfer.effectAllowed = 'copy'
}

export const SidePanel = forwardRef<HTMLElement, SidePanelProps>(function SidePanel(
  { discardActive },
  ref,
) {
  return (
    <aside
      ref={ref}
      className={`side-panel${discardActive ? ' side-panel--discard' : ''}`}
      aria-label="Side panel"
    >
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
      <p className="side-panel__hint">Drag a node here to delete it.</p>
      {discardActive && <div className="discard-overlay">Drop to delete</div>}
    </aside>
  )
})
