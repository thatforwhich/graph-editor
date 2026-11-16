# Graph Editor: Specification (v1)

A browser app for drawing state diagrams/graphs: drag nodes from a side panel onto a canvas, connect them with typed edges, rearrange freely, and discard things by dragging them back to the side panel.

Owner: Andreas. Built by the agent on agentbox, one milestone per pull request.

## 1. Layout

- **Side panel** (left, fixed width ~220 px), two sections:
  - **Nodes:** three draggable items: **Start**, **State**, **End**.
  - **Edges:** a picker with four edge types; exactly one is active at a time (default: *Directed, unweighted*):
    - Directed, unweighted · Directed, weighted · Undirected, unweighted · Undirected, weighted
  - When something from the canvas is dragged over the panel, the panel visibly highlights as a **discard zone** (e.g. red tint + "Drop to delete").
- **Diagram area** (rest of the window): pan, zoom, background grid.

## 2. Nodes

| Kind | Look | Rules |
|---|---|---|
| Start | Circle with a short incoming arrow (state-machine convention) | **At most one** in the diagram. Dropping a second one is refused with a short visible message ("Only one start node allowed") and nothing is added |
| State | Plain circle | Any number |
| End | Double circle | **At most one** in the diagram. Dropping a second one is refused with a short visible message ("Only one end node allowed") and nothing is added |

- **Adding:** drag a node kind from the panel and drop it on the canvas: it appears where it was dropped.
- **Label:** auto-assigned `q0`, `q1`, `q2`, … (smallest n such that no current node is labeled `qn`; numbers of deleted or renamed nodes may be reused). Double-click a node to edit its label; Enter or click away saves; Escape cancels; an empty label is refused (keeps the old one). Labels need not be unique.
- **Moving:** drag a node on the canvas; all edges attached to it follow continuously.
- Nodes have connection handles for drawing edges (see §3).

## 3. Edges

- **Creating:** with an edge type active in the panel, drag from one node's handle to another node (or the same node, see self-loops). The new edge gets the active type. Changing the active type later does not change existing edges.
- **Directed:** arrowhead at the target end. **Undirected:** no arrowheads.
- **Weighted:** shows its weight as a label at the middle of the edge. New weighted edges start with weight `1`. Double-click the label to edit.
  - **Integers only:** an optional minus sign followed by digits (e.g. `3`, `0`, `-2`, `-15`). Surrounding spaces are trimmed. Anything else (`abc`, empty, `0.5`, `-2.5`, `1,5`, `--2`, `+3`) is refused with a visible hint and the old value is kept.
- **Unweighted:** no label.
- **Self-loops: allowed.** An edge from a node to itself is drawn as a visible loop above the node (with arrowhead if directed, weight label if weighted). Must not collapse into an invisible zero-length line.
- **No parallel edges** (rule decided for v1):
  - Directed: at most one edge per ordered pair. `A→B` and `B→A` may both exist.
  - Undirected: an undirected edge between A and B blocks any other edge between A and B (in either direction, directed or not), and vice versa.
  - A refused connection shows a short message ("These nodes are already connected") and adds nothing.
- **Mixed graphs** (directed and undirected edges together) are allowed.

## 4. Discarding (deleting)

- **Node:** drag a node from the canvas and release it over the side panel → the node and **all its edges** are removed. Released anywhere else on the canvas → it just moves.
- **Edge:** drag either end of an edge (its endpoint) and release it over the side panel → the edge is removed. Released on another valid node → the edge is reconnected there (same parallel-edge rules apply). Released on empty canvas → no change.
- **Keyboard (extra):** select a node or edge and press Delete or Backspace to remove it (not while editing a label).
- Deleting the start (or end) node frees the slot: a new start (or end) node can then be added.

## 5. Out of scope for v1

Saving/loading (the diagram resets on reload) · undo/redo · multi-select · simulation/algorithms · mobile/touch support · accounts or a backend.

## 6. Architecture rules

- **Graph logic is a pure TypeScript module** (`src/graph/`): no React, no DOM. It owns the rules: add node (incl. one-start rule), label assignment, connect (incl. parallel-edge rule and self-loops), weight validation, delete node (cascading edges), delete edge, reconnect. The UI calls it; React Flow only renders and reports user actions.
- Every rule in §2–§4 has unit tests against that module.
- The UI layer may keep React Flow's state in sync from the graph module, but must not re-implement the rules.

## 7. Acceptance checklist (whole v1)

1. Drag Start, State, End onto the canvas → three nodes with labels q0, q1, q2 and the right looks.
2. A second Start, or a second End, is refused with a message.
3. With each of the four edge types, connect two nodes → arrowheads/labels match the type.
4. A weighted edge's weight can be changed to `-2`; `abc` and `2.5` are refused and the old weight stays.
5. A self-loop on a node is clearly visible, with arrow/weight as its type requires.
6. A second edge between already-connected nodes is refused per §3 (and `A→B` + `B→A` directed is allowed).
7. Moving a node keeps all its edges (including self-loops) attached.
8. Dragging a node onto the side panel deletes it and its edges; the panel highlights while hovering.
9. Dragging an edge endpoint onto the side panel deletes the edge.
10. Delete/Backspace removes the selected item.
11. `npm run lint`, `npm test`, `npm run build` all pass.

## 8. Milestones (one PR each)

| # | Scope | Done when |
|---|---|---|
| M1 | Scaffold (Vite + React + TypeScript + React Flow), side panel with the three node kinds, drop onto canvas, labels, moving, **discard node by dragging onto the panel**, `src/graph/` module + tests for node rules | Checklist 1, 2, 7 (nodes only), 8 |
| M2 | Edge type picker, connecting, directed/undirected rendering, weights + numeric validation, self-loops, no-parallel-edges rule, tests | Checklist 3–7 |
| M3 | Edge discard by dragging an endpoint onto the panel, reconnecting, keyboard delete, label editing polish, messages | Checklist 8–11, whole list passes |
