// Presentation-only geometry for edges between circular nodes.

export interface Point {
  x: number
  y: number
}

export interface EdgeGeometry {
  path: string
  label: Point
}

/** How far the two edges of an A→B / B→A pair bow apart. */
const CURVE_OFFSET = 36
/** Self-loop shape: endpoint angles on the circle and control-point spread/height. */
const LOOP_START_DEG = -130
const LOOP_END_DEG = -50
const LOOP_SPREAD = 52
const LOOP_HEIGHT = 70

function unit(dx: number, dy: number): Point {
  const len = Math.hypot(dx, dy)
  return len === 0 ? { x: 1, y: 0 } : { x: dx / len, y: dy / len }
}

function onCircle(c: Point, r: number, toward: Point): Point {
  const d = unit(toward.x - c.x, toward.y - c.y)
  return { x: c.x + d.x * r, y: c.y + d.y * r }
}

const fmt = (p: Point) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`

/** A loop above the node, leaving and entering the circle at its top. */
export function selfLoop(c: Point, r: number): EdgeGeometry {
  const at = (deg: number) => {
    const rad = (deg * Math.PI) / 180
    return { x: c.x + r * Math.cos(rad), y: c.y + r * Math.sin(rad) }
  }
  const s = at(LOOP_START_DEG)
  const e = at(LOOP_END_DEG)
  const c1 = { x: c.x - LOOP_SPREAD, y: c.y - r - LOOP_HEIGHT }
  const c2 = { x: c.x + LOOP_SPREAD, y: c.y - r - LOOP_HEIGHT }
  return {
    path: `M ${fmt(s)} C ${fmt(c1)} ${fmt(c2)} ${fmt(e)}`,
    label: { x: (s.x + 3 * c1.x + 3 * c2.x + e.x) / 8, y: (s.y + 3 * c1.y + 3 * c2.y + e.y) / 8 },
  }
}

/**
 * Edge between two different circles of radius r, from boundary to boundary.
 * `curved` bows the edge to its left so that A→B and B→A don't overlap.
 */
export function between(a: Point, b: Point, r: number, curved: boolean): EdgeGeometry {
  if (!curved) {
    const s = onCircle(a, r, b)
    const e = onCircle(b, r, a)
    return { path: `M ${fmt(s)} L ${fmt(e)}`, label: { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 } }
  }
  const d = unit(b.x - a.x, b.y - a.y)
  const ctrl = { x: (a.x + b.x) / 2 + d.y * CURVE_OFFSET, y: (a.y + b.y) / 2 - d.x * CURVE_OFFSET }
  const s = onCircle(a, r, ctrl)
  const e = onCircle(b, r, ctrl)
  return {
    path: `M ${fmt(s)} Q ${fmt(ctrl)} ${fmt(e)}`,
    label: { x: 0.25 * s.x + 0.5 * ctrl.x + 0.25 * e.x, y: 0.25 * s.y + 0.5 * ctrl.y + 0.25 * e.y },
  }
}
