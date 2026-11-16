import type { EdgeKind } from '../graph'

export interface EdgeKindOption {
  key: string
  title: string
  kind: EdgeKind
}

export const EDGE_KIND_OPTIONS: EdgeKindOption[] = [
  { key: 'directed-unweighted', title: 'Directed, unweighted', kind: { directed: true, weighted: false } },
  { key: 'directed-weighted', title: 'Directed, weighted', kind: { directed: true, weighted: true } },
  { key: 'undirected-unweighted', title: 'Undirected, unweighted', kind: { directed: false, weighted: false } },
  { key: 'undirected-weighted', title: 'Undirected, weighted', kind: { directed: false, weighted: true } },
]

export const DEFAULT_EDGE_KIND_KEY = 'directed-unweighted'
