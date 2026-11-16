import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WEIGHT,
  MESSAGES,
  addNode,
  connect,
  deleteEdge,
  deleteNode,
  emptyGraph,
  moveNode,
  parseWeight,
  reconnectEdge,
  setWeight,
  type EdgeKind,
  type Graph,
} from './graph'

const DU: EdgeKind = { directed: true, weighted: false }
const DW: EdgeKind = { directed: true, weighted: true }
const UU: EdgeKind = { directed: false, weighted: false }
const UW: EdgeKind = { directed: false, weighted: true }
const ALL_KINDS = { DU, DW, UU, UW }

/** Graph with state nodes A, B, C (ids returned for convenience). */
function abc(): { g: Graph; A: string; B: string; C: string } {
  let g = emptyGraph()
  for (let i = 0; i < 3; i++) {
    const r = addNode(g, 'state', { x: i * 100, y: 0 })
    if (!r.ok) throw new Error(r.error)
    g = r.graph
  }
  const [A, B, C] = g.nodes.map((n) => n.id)
  return { g, A, B, C }
}

/** Apply connections in order, failing the test if any is refused. */
function chain(g: Graph, ...steps: [string, string, EdgeKind][]): Graph {
  for (const [s, t, k] of steps) {
    const r = connect(g, s, t, k)
    if (!r.ok) throw new Error(`${s}->${t}: ${r.error}`)
    g = r.graph
  }
  return g
}

describe('connect', () => {
  it.each(Object.entries(ALL_KINDS))('creates an edge with the given type (%s)', (_, kind) => {
    const { g, A, B } = abc()
    const r = connect(g, A, B, kind)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value).toMatchObject({ source: A, target: B, ...kind })
    expect(r.graph.edges).toHaveLength(1)
  })

  it('gives new weighted edges weight 1 and unweighted edges no weight', () => {
    const { g, A, B, C } = abc()
    const w = connect(g, A, B, DW)
    const u = connect(g, A, C, DU)
    expect(w.ok && w.value.weight).toBe(DEFAULT_WEIGHT)
    expect(DEFAULT_WEIGHT).toBe(1)
    expect(u.ok && 'weight' in u.value).toBe(false)
  })

  it('gives edges unique ids that do not collide with node ids', () => {
    const { g, A, B, C } = abc()
    const g2 = chain(g, [A, B, DU], [B, C, DU])
    const ids = [...g2.nodes, ...g2.edges].map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('refuses unknown nodes', () => {
    const { g, A } = abc()
    expect(connect(g, A, 'nope', DU)).toEqual({ ok: false, error: MESSAGES.unknownNode })
  })

  it('does not change existing edges (their type is fixed)', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, DU])
    const g2 = chain(g1, [B, C, UW])
    expect(g2.edges[0]).toEqual(g1.edges[0])
  })

  it('allows mixed graphs (directed and undirected edges together)', () => {
    const { g, A, B, C } = abc()
    expect(chain(g, [A, B, DU], [B, C, UU], [C, A, DW]).edges).toHaveLength(3)
  })
})

describe('self-loops', () => {
  it.each(Object.entries(ALL_KINDS))('are allowed (%s)', (_, kind) => {
    const { g, A } = abc()
    const r = connect(g, A, A, kind)
    expect(r.ok && r.value).toMatchObject({ source: A, target: A })
  })

  it('a second directed self-loop on the same node is refused', () => {
    const { g, A } = abc()
    expect(connect(chain(g, [A, A, DU]), A, A, DW).ok).toBe(false)
  })

  it('an undirected self-loop blocks a directed one and vice versa', () => {
    const { g, A } = abc()
    expect(connect(chain(g, [A, A, UU]), A, A, DU).ok).toBe(false)
    expect(connect(chain(g, [A, A, DU]), A, A, UU).ok).toBe(false)
  })

  it('self-loops on different nodes are independent', () => {
    const { g, A, B } = abc()
    expect(chain(g, [A, A, DU], [B, B, DU]).edges).toHaveLength(2)
  })
})

describe('no parallel edges', () => {
  it('refuses a second directed edge for the same ordered pair, with a message', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DU])
    expect(connect(g1, A, B, DW)).toEqual({ ok: false, error: MESSAGES.alreadyConnected })
    expect(g1.edges).toHaveLength(1)
  })

  it('allows A→B and B→A directed', () => {
    const { g, A, B } = abc()
    expect(chain(g, [A, B, DU], [B, A, DW]).edges).toHaveLength(2)
  })

  it('an undirected edge blocks every other edge between the same nodes', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, UU])
    for (const [s, t] of [
      [A, B],
      [B, A],
    ]) {
      for (const kind of Object.values(ALL_KINDS)) {
        expect(connect(g1, s, t, kind).ok).toBe(false)
      }
    }
  })

  it('an undirected edge is refused if any edge already exists between the nodes', () => {
    const { g, A, B } = abc()
    expect(connect(chain(g, [A, B, DU]), A, B, UU).ok).toBe(false)
    expect(connect(chain(g, [A, B, DU]), B, A, UW).ok).toBe(false)
  })

  it('edges between other pairs are not affected', () => {
    const { g, A, B, C } = abc()
    expect(chain(g, [A, B, UU], [A, C, UU], [B, C, DU], [C, B, DU]).edges).toHaveLength(4)
  })
})

describe('parseWeight', () => {
  it.each([
    ['3', 3],
    ['0', 0],
    ['-2', -2],
    ['-15', -15],
    ['  7  ', 7],
    ['007', 7],
    ['-0', 0],
  ])('accepts %j', (text, value) => {
    expect(parseWeight(text)).toEqual({ ok: true, value })
  })

  it.each(['abc', '', '   ', '0.5', '-2.5', '2.', '.5', '1,5', '--2', '+3', '1e3', '- 2', '2-', '99999999999999999999'])(
    'refuses %j',
    (text) => {
      expect(parseWeight(text)).toEqual({ ok: false, error: MESSAGES.invalidWeight })
    },
  )
})

describe('setWeight', () => {
  it('changes the weight of a weighted edge, e.g. to -2', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DW])
    const r = setWeight(g1, g1.edges[0].id, '-2')
    expect(r.ok && r.graph.edges[0].weight).toBe(-2)
  })

  it.each(['abc', '2.5'])('refuses %j and keeps the old weight', (text) => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, UW])
    expect(setWeight(g1, g1.edges[0].id, text)).toEqual({ ok: false, error: MESSAGES.invalidWeight })
    expect(g1.edges[0].weight).toBe(1)
  })

  it('refuses unweighted and unknown edges', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DU])
    expect(setWeight(g1, g1.edges[0].id, '3').ok).toBe(false)
    expect(setWeight(g1, 'nope', '3').ok).toBe(false)
  })
})

describe('edges and node changes', () => {
  it('moving a node keeps its edges, including self-loops', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DW], [A, A, UU])
    expect(moveNode(g1, A, { x: 40, y: 40 }).edges).toEqual(g1.edges)
  })

  it('deleting a node removes its edges and frees the pair for new connections', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, UU], [A, A, DU], [B, C, DU])
    const g2 = deleteNode(g1, A)
    expect(g2.edges.map((e) => [e.source, e.target])).toEqual([[B, C]])
  })
})

describe('deleteEdge', () => {
  it('removes only that edge and keeps both nodes', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, DU], [B, C, UW], [A, A, DU])
    const g2 = deleteEdge(g1, g1.edges[1].id)
    expect(g2.edges.map((e) => [e.source, e.target])).toEqual([
      [A, B],
      [A, A],
    ])
    expect(g2.nodes).toEqual(g1.nodes)
  })

  it('frees the pair so the nodes can be connected again', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, UU])
    expect(connect(deleteEdge(g1, g1.edges[0].id), A, B, DU).ok).toBe(true)
  })

  it('ignores unknown ids', () => {
    const { g } = abc()
    expect(deleteEdge(g, 'nope')).toBe(g)
  })
})

describe('reconnectEdge', () => {
  it('moves the target end, keeping id, type and weight', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, DW])
    const w = setWeight(g1, g1.edges[0].id, '-4')
    if (!w.ok) throw new Error(w.error)
    const r = reconnectEdge(w.graph, g1.edges[0].id, 'target', C)
    expect(r.ok && r.value).toEqual({ ...w.value, target: C })
    expect(r.ok && r.graph.edges).toHaveLength(1)
  })

  it('moves the source end', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, DU])
    const r = reconnectEdge(g1, g1.edges[0].id, 'source', C)
    expect(r.ok && [r.value.source, r.value.target]).toEqual([C, B])
  })

  it('can turn an edge into a self-loop and back', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DU])
    const loop = reconnectEdge(g1, g1.edges[0].id, 'target', A)
    expect(loop.ok && [loop.value.source, loop.value.target]).toEqual([A, A])
    if (!loop.ok) return
    const back = reconnectEdge(loop.graph, g1.edges[0].id, 'source', B)
    expect(back.ok && [back.value.source, back.value.target]).toEqual([B, A])
  })

  it('dropping the end on the same node changes nothing', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DU])
    const r = reconnectEdge(g1, g1.edges[0].id, 'target', B)
    expect(r.ok && r.graph).toBe(g1)
  })

  it('applies the parallel-edge rule (directed duplicate)', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, DU], [A, C, DU])
    expect(reconnectEdge(g1, g1.edges[1].id, 'target', B)).toEqual({
      ok: false,
      error: MESSAGES.alreadyConnected,
    })
  })

  it('allows reversing onto an existing opposite directed edge (A→B + B→A)', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, DU], [C, A, DU])
    const r = reconnectEdge(g1, g1.edges[1].id, 'source', B) // C→A becomes B→A
    expect(r.ok).toBe(true)
  })

  it('applies the parallel-edge rule (undirected blocks any edge)', () => {
    const { g, A, B, C } = abc()
    const g1 = chain(g, [A, B, UU], [C, B, DU])
    expect(reconnectEdge(g1, g1.edges[1].id, 'source', A).ok).toBe(false)
    const g2 = chain(g, [A, B, DU], [A, C, UW])
    expect(reconnectEdge(g2, g2.edges[1].id, 'target', B).ok).toBe(false)
  })

  it('does not count the edge itself as a parallel edge', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, UU])
    // A–B becomes the self-loop B–B; the old A–B edge (itself) must not block this.
    expect(reconnectEdge(g1, g1.edges[0].id, 'source', B).ok).toBe(true)
  })

  it('refuses unknown edges and nodes', () => {
    const { g, A, B } = abc()
    const g1 = chain(g, [A, B, DU])
    expect(reconnectEdge(g1, 'nope', 'target', A)).toEqual({ ok: false, error: MESSAGES.unknownEdge })
    expect(reconnectEdge(g1, g1.edges[0].id, 'target', 'nope')).toEqual({
      ok: false,
      error: MESSAGES.unknownNode,
    })
  })
})
