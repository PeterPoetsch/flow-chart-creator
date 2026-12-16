# FlowSketch – Implementation Plan

Visual flowchart and journey-mapping editor. Visual communication only — no workflow execution.

## Decisions locked in
- UI language: English.
- Monorepo with npm workspaces: `frontend/` (React + Vite, JS/JSX) and `backend/` (NestJS, TypeScript).
- Styling: Tailwind CSS (v4, Vite plugin) driven by CSS variables for light/dark themes.
- Canvas: `@xyflow/react`. State: Zustand. Export: `html-to-image`.
- Storage: one JSON file per drawing in `data/drawings/{id}.json` + `data/index.json` summary index.
- No auth, no database.
- Run modes:
  - `npm run dev` → Vite (5173) + Nest (3000) concurrently, Vite proxies `/api`.
  - `npm run build && npm start` → Nest serves the built frontend and the API on one port (3000, localhost).
- Tests:
  - Backend: unit tests for the storage service and e2e tests (supertest) for the API, run with
    Node's built-in test runner (NestJS 12 ships as ESM-only, which Jest cannot load reliably).
  - Frontend: Vitest for validation rules, safe export filenames, undo/redo history, preview geometry.
  - One Playwright smoke test (create drawing → add nodes → autosave → reload → persisted).

## Milestones (all done)
1. Scaffold workspaces, tooling, scripts. ✔ when `npm install` and both dev servers start.
2. Backend: storage service (atomic write, .bak, index, id validation), DTO validation, controller, error shape, CORS, localhost binding, static serving. Tests.
3. Frontend shell: routing (library ↔ editor via hash routes), API client, theme hook.
4. Library: grid, cards with SVG preview from node positions, search, rename, duplicate, delete with confirm, empty state.
5. Editor canvas: four custom nodes, palette (drag + click), edges with arrowheads, Decision yes/no handles, minimap, controls, dot grid.
6. Inspector: node + edge + empty state.
7. Editing: undo/redo, copy/paste/duplicate/delete, keyboard shortcuts, context menu.
8. Autosave (800 ms debounce, skip while dragging, retry on error, flush on leave/export).
9. Validation panel (non-blocking).
10. Export SVG/PNG (full diagram, white background, no chrome, 2x PNG).
11. Polish, README, tests green, push.

## Additions beyond the brief
- `PATCH /api/drawings/:id` for renaming from the library without sending the full drawing.
- `index.json` stores lightweight preview geometry, so the library can draw previews without
  loading every drawing.
- Failed saves are backed up in `localStorage` and offered for restore on next open.

## Out of scope (v1)
Execution/simulation, collaboration, accounts, deployment automation, server-side rendering, PDF, comments, mobile editing, AI, import.
