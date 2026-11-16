import type { NodeKind } from '../graph'

/** MIME type used when dragging a node kind from the side panel. */
export const NODE_KIND_MIME = 'application/x-graph-editor-node-kind'

/** Rendered node diameter in px; used to center a dropped node on the cursor. */
export const NODE_SIZE = 56

export const NODE_KINDS: { kind: NodeKind; title: string }[] = [
  { kind: 'start', title: 'Start' },
  { kind: 'state', title: 'State' },
  { kind: 'end', title: 'End' },
]

export function isNodeKind(value: string): value is NodeKind {
  return NODE_KINDS.some((k) => k.kind === value)
}
