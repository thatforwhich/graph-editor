import { describe, expect, it } from 'vitest'
import {
  MESSAGES,
  addNode,
  deleteNode,
  emptyGraph,
  moveNode,
  nextLabel,
  renameNode,
  type Graph,
  type GraphEdge,
  type NodeKind,
} from './graph'

const at = { x: 0, y: 0 }

/** Add nodes of the given kinds, failing the test if any is refused. */
function build(...kinds: NodeKind[]): Graph {
  let g = emptyGraph()
  for (const kind of kinds) {
    const r = addNode(g, kind, at)
    if (!r.ok) throw new Error(r.error)
    g = r.graph
  }
  return g
}

function edge(id: string, source: string, target: string): GraphEdge {
  return { id, source, target, directed: true, weighted: false }
}

describe('addNode', () => {
  it('adds start, state and end nodes with labels q0, q1, q2', () => {
    const g = build('start', 'state', 'end')
    expect(g.nodes.map((n) => [n.kind, n.label])).toEqual([
      ['start', 'q0'],
      ['state', 'q1'],
      ['end', 'q2'],
    ])
  })

  it('places the node at the given position', () => {
    const r = addNode(emptyGraph(), 'state', { x: 12, y: -34 })
    expect(r.ok && r.value.position).toEqual({ x: 12, y: -34 })
  })

  it('gives every node a unique id, also after deletions', () => {
    let g = build('state', 'state')
    g = deleteNode(g, g.nodes[1].id)
    const r = addNode(g, 'state', at)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const ids = r.graph.nodes.map((n) => n.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('allows any number of state nodes', () => {
    const g = build('state', 'state', 'state', 'state')
    expect(g.nodes).toHaveLength(4)
  })

  it('does not modify the input graph', () => {
    const g = emptyGraph()
    addNode(g, 'state', at)
    expect(g.nodes).toHaveLength(0)
  })
})

describe('one start node rule', () => {
  it('refuses a second start node with a message and adds nothing', () => {
    const g = build('start', 'state')
    const r = addNode(g, 'start', at)
    expect(r).toEqual({ ok: false, error: MESSAGES.secondStart })
    expect(g.nodes).toHaveLength(2)
  })

  it('allows a new start node after the old one was deleted', () => {
    let g = build('start')
    g = deleteNode(g, g.nodes[0].id)
    expect(addNode(g, 'start', at).ok).toBe(true)
  })
})

describe('one end node rule', () => {
  it('refuses a second end node with a message and adds nothing', () => {
    const g = build('end', 'state')
    const r = addNode(g, 'end', at)
    expect(r).toEqual({ ok: false, error: MESSAGES.secondEnd })
    expect(g.nodes).toHaveLength(2)
  })

  it('allows a new end node after the old one was deleted', () => {
    let g = build('end')
    g = deleteNode(g, g.nodes[0].id)
    expect(addNode(g, 'end', at).ok).toBe(true)
  })

  it('allows one start and one end node together', () => {
    expect(build('start', 'end').nodes).toHaveLength(2)
  })
})

describe('nextLabel', () => {
  it('starts at q0', () => {
    expect(nextLabel(emptyGraph())).toBe('q0')
  })

  it('reuses the lowest number freed by a deleted node', () => {
    let g = build('state', 'state', 'state') // q0 q1 q2
    g = deleteNode(g, g.nodes[1].id)
    expect(nextLabel(g)).toBe('q1')
  })

  it('treats a renamed-away number as free', () => {
    const g = build('state', 'state') // q0 q1
    const r = renameNode(g, g.nodes[0].id, 'idle')
    expect(r.ok && nextLabel(r.graph)).toBe('q0')
  })

  it('skips numbers taken by a node renamed to q<n>', () => {
    const g = build('state') // q0
    const r = renameNode(g, g.nodes[0].id, 'q1')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const r2 = addNode(r.graph, 'state', at)
    expect(r2.ok && r2.value.label).toBe('q0')
    if (!r2.ok) return
    expect(nextLabel(r2.graph)).toBe('q2')
  })
})

describe('renameNode', () => {
  it('changes the label', () => {
    const g = build('state')
    const r = renameNode(g, g.nodes[0].id, 'idle')
    expect(r.ok && r.graph.nodes[0].label).toBe('idle')
  })

  it('trims surrounding spaces', () => {
    const g = build('state')
    const r = renameNode(g, g.nodes[0].id, '  idle  ')
    expect(r.ok && r.value.label).toBe('idle')
  })

  it.each(['', '   '])('refuses an empty label (%j) and keeps the old one', (label) => {
    const g = build('state')
    expect(renameNode(g, g.nodes[0].id, label)).toEqual({ ok: false, error: MESSAGES.emptyLabel })
    expect(g.nodes[0].label).toBe('q0')
  })

  it('allows duplicate labels', () => {
    const g = build('state', 'state')
    const r = renameNode(g, g.nodes[1].id, 'q0')
    expect(r.ok && r.graph.nodes.map((n) => n.label)).toEqual(['q0', 'q0'])
  })

  it('refuses an unknown node id', () => {
    expect(renameNode(emptyGraph(), 'nope', 'x').ok).toBe(false)
  })
})

describe('moveNode', () => {
  it('updates only the moved node position', () => {
    const g = build('state', 'state')
    const moved = moveNode(g, g.nodes[0].id, { x: 100, y: 50 })
    expect(moved.nodes[0].position).toEqual({ x: 100, y: 50 })
    expect(moved.nodes[1].position).toEqual(at)
    expect(g.nodes[0].position).toEqual(at)
  })

  it('keeps all edges attached (edges reference node ids)', () => {
    const g0 = build('state', 'state')
    const [a, b] = g0.nodes
    const g = { ...g0, edges: [edge('e1', a.id, b.id), edge('e2', a.id, a.id)] }
    const moved = moveNode(g, a.id, { x: 5, y: 5 })
    expect(moved.edges).toEqual(g.edges)
  })

  it('ignores unknown ids', () => {
    const g = build('state')
    expect(moveNode(g, 'nope', { x: 1, y: 1 })).toBe(g)
  })
})

describe('deleteNode', () => {
  it('removes the node and all its edges, including self-loops, keeping other edges', () => {
    const g0 = build('state', 'state', 'state')
    const [a, b, c] = g0.nodes
    const g: Graph = {
      ...g0,
      edges: [
        edge('ab', a.id, b.id),
        edge('ba', b.id, a.id),
        edge('aa', a.id, a.id),
        edge('bc', b.id, c.id),
      ],
    }
    const after = deleteNode(g, a.id)
    expect(after.nodes.map((n) => n.id)).toEqual([b.id, c.id])
    expect(after.edges.map((e) => e.id)).toEqual(['bc'])
  })

  it('ignores unknown ids', () => {
    const g = build('state')
    expect(deleteNode(g, 'nope')).toBe(g)
  })
})
