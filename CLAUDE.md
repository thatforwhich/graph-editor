# CLAUDE.md: graph-editor

Browser app for drawing graphs/state diagrams. **The full specification is `SPEC.md`: read it before any work. It wins over anything else, including your own ideas; if something in it seems wrong or ambiguous, ask in the PR or the chat instead of guessing.**

## Stack
- Vite + React + TypeScript (strict), npm.
- Diagram: React Flow, package `@xyflow/react` (v12). Do not add other diagram libraries.
- Tests: Vitest for `src/graph/` (pure logic). Lint: ESLint (the Vite React-TS template config).
- No backend, no state-management library, no CSS framework unless asked. Plain CSS (or CSS modules) is fine.
- Ask before adding any dependency not listed here.

## Structure
- `src/graph/`: pure TypeScript graph model and all rules (no React, no DOM imports). Every rule has a unit test.
- `src/components/`: React components (side panel, canvas, custom node and edge types).
- Keep the UI thin: it calls `src/graph/` and renders the result.

## Commands
| Task | Command |
|---|---|
| Install | `npm ci` (or `npm install` when adding an approved dependency) |
| Dev server | `npm run dev` (Vite must listen on all interfaces and allow the host `agentbox`; see below) |
| Tests | `npm test` (Vitest, run once, not watch mode) |
| Lint | `npm run lint` |
| Build | `npm run build` |

Vite config for remote viewing: `server: { host: true, port: 5173, strictPort: true, allowedHosts: ['agentbox'] }`. Andreas opens `http://agentbox:5173` from his laptop over Tailscale.

## How to work
- One milestone from `SPEC.md` §8 per pull request. Branch `agent/<milestone>-<topic>`, e.g. `agent/m1-nodes`.
- Before opening a PR: `npm run lint`, `npm test` and `npm run build` must pass.
- **Check the UI in Chrome** (Claude in Chrome) at `http://localhost:5173`: walk through the milestone's checklist items from `SPEC.md` §7 and report in the PR which ones you verified and how. If drag-and-drop can't be driven through the browser tool, say so explicitly instead of claiming it works.
- PR description: what changed, checklist items covered, test results, anything left out or uncertain.
- Stop the dev server when you're done (don't leave stray processes).

## Git rules (also in ~/work/CLAUDE.md)
Never commit or push to `main`, never force-push, never merge PRs: Andreas reviews and merges. No secrets in commits.
