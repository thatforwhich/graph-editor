import { createContext, useContext } from 'react'

export interface GraphActions {
  /** Try to rename a node. Returns false (and shows a message) if the label was refused. */
  renameNode: (id: string, label: string) => boolean
  /** Try to set an edge weight from user text. Returns false (and shows a message) if refused. */
  setWeight: (edgeId: string, text: string) => boolean
}

export const GraphActionsContext = createContext<GraphActions | null>(null)

export function useGraphActions(): GraphActions {
  const actions = useContext(GraphActionsContext)
  if (!actions) throw new Error('useGraphActions must be used inside GraphActionsContext')
  return actions
}
