import { createContext, useContext } from 'react'
import type { EdgeEnd } from '../graph'

export interface GraphActions {
  /** Try to rename a node. Returns false (and shows a message) if the label was refused. */
  renameNode: (id: string, label: string) => boolean
  /** Try to set an edge weight from user text. Returns false (and shows a message) if refused. */
  setWeight: (edgeId: string, text: string) => boolean
  /** An edge end is being dragged; screen coordinates of the pointer. */
  edgeEndMove: (clientX: number, clientY: number) => void
  /** An edge end was released: over the side panel deletes, over a node reconnects, else nothing. */
  edgeEndDrop: (edgeId: string, end: EdgeEnd, clientX: number, clientY: number) => void
}

export const GraphActionsContext = createContext<GraphActions | null>(null)

export function useGraphActions(): GraphActions {
  const actions = useContext(GraphActionsContext)
  if (!actions) throw new Error('useGraphActions must be used inside GraphActionsContext')
  return actions
}
