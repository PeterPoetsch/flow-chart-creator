# FlowSketch

A lightweight visual editor for **flowcharts and customer journey maps**. Place Start, Step,
Decision and End nodes on an infinite canvas, connect them with labelled arrows, and export the
result as SVG or PNG. Drawings are autosaved as JSON files on the server and organised in a
searchable library.

FlowSketch is for visual communication only. It does not execute workflows or connect to
external services.

## Quick start

Requirements: Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the NestJS API on
`http://127.0.0.1:3000`.

### Production build

```bash
npm run build
npm start          # http://127.0.0.1:3000 serves the app and the API
```

Deploying to Hostinger (Node.js web app or VPS): see [DEPLOY.md](DEPLOY.md).

### Configuration (environment variables for the backend)

| Variable      | Default                  | Purpose                                         |
| ------------- | ------------------------ | ----------------------------------------------- |
| `HOST`        | `127.0.0.1`              | Interface to bind (localhost only by default)   |
| `PORT`        | `3000`                   | HTTP port                                       |
| `DATA_DIR`    | `<repo>/data`            | Where drawings are stored                       |
| `CORS_ORIGIN` | `http://localhost:5173`  | The only origin allowed by CORS                 |
| `STATIC_DIR`  | `<repo>/frontend/dist`   | Built frontend served at `/` (if it exists)     |
| `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD` | *(off)* | Password-protect UI and API (use in production) |
| `TRUST_PROXY` | `1`                      | Reverse proxies in front of the app             |

Settings can also be put in a `.env` file in the repository root (see `.env.example`).
`GET /api/health` returns `{"status":"ok"}` without a login.

## Tests

```bash
npm test               # backend (node:test + supertest) and frontend (Vitest) unit tests
npm run build && npm run test:smoke   # Playwright smoke test against the production build
npm run build && npm run test:smoke:mobile   # the same by touch on an emulated iPhone
```

The smoke tests need a Playwright Chromium (`npx playwright install chromium`), or set
`PLAYWRIGHT_CHROMIUM_PATH` to an existing Chromium binary.

## Using the editor

- **Add nodes:** drag from the left palette onto the canvas, or click a palette item to add it
  in the middle of the view.
- **Connect:** drag from a node's right-hand dot to another node's left-hand dot. Decision
  nodes have a **Yes** output (right) and a **No** output (bottom); those edges are labelled
  automatically.
- **Edit:** select a node or arrow and use the inspector on the right (label, description,
  accent color, line style).
- **Right-click** a node for Duplicate, Delete and Disconnect.
- **Validation** (top bar) lists structural warnings: missing Start/End, missing Decision
  branches, unconnected or unreachable nodes, End nodes with outgoing arrows, duplicate
  connections. Warnings never block saving.
- **Export** the whole diagram (not only the visible part) as SVG or 2× PNG on white.

### On phones and tablets

Below 900 px width the sidebars make room for the canvas:

- **Add:** tap a node type in the bottom bar.
- **Connect:** select a node, tap **Connect** (or **Yes →** / **No →**), then tap the target node.
- **Edit, duplicate, disconnect, delete:** use the bar that appears when something is selected.
- **Export and theme** are in the **⋯** menu.
- A drawing always opens fitted to the small screen; the view saved on desktop is not changed.

| Shortcut                    | Action            |
| --------------------------- | ----------------- |
| Delete / Backspace          | Delete selection  |
| Ctrl/⌘+Z                    | Undo              |
| Ctrl/⌘+Shift+Z (Ctrl+Y)     | Redo              |
| Ctrl/⌘+C, Ctrl/⌘+V          | Copy, paste       |
| Ctrl/⌘+D                    | Duplicate         |
| Ctrl/⌘+A                    | Select all        |
| Shift+drag                  | Box select        |
| Escape                      | Clear selection   |

### Saving

Changes are saved 800 ms after you stop editing (never in the middle of a drag), and
immediately when you leave the editor or export. The top bar shows **Saving…**, **Saved** or
**Error** with a **Retry** button. If a save fails, the latest state is kept in the browser
(`localStorage`); when you open the drawing again you can restore it.

## Architecture

```
backend/                NestJS (TypeScript, ESM)
  src/main.ts           bootstrap: env config, localhost binding
  src/app.setup.ts      /api prefix, validation pipe, error filter, CORS, static files
  src/drawings/         controller → service → storage service (the only filesystem access)
frontend/               React + Vite (JavaScript/JSX), Tailwind CSS v4
  src/store/            Zustand editor store (nodes, edges, selection, history, save state)
  src/components/       Library, Canvas, Nodes, Edges, Inspector, Validation, Export, Layout
  src/hooks/            autosave, undo/redo, theme, keyboard shortcuts, hash routing
  src/utils/            validation, export, previews, history, serialization, filenames
scripts/smoke.mjs       end-to-end smoke test
```

### Storage

- `data/drawings/{id}.json`: one pretty-printed JSON file per drawing (`version: 1`).
- `data/drawings/{id}.json.bak`: the previous version, kept on every overwrite.
- `data/index.json`: summaries for the library (name, dates, counts, preview geometry). It is
  rebuilt automatically from the drawing files if it is missing or corrupt.

Writes are atomic (temporary file + rename) and serialised in-process. IDs are
`crypto.randomUUID()` values; ids with `..` or path separators are rejected.

### API

| Method & path                       | Description                                         |
| ----------------------------------- | --------------------------------------------------- |
| `GET /api/drawings`                 | Summaries, most recently edited first              |
| `GET /api/drawings/:id`             | Full drawing                                        |
| `POST /api/drawings`                | Create (optional `name`, `description`)             |
| `PUT /api/drawings/:id`             | Replace the editable state (name, description, viewport, nodes, edges) |
| `PATCH /api/drawings/:id`           | Update `name` / `description` only (library rename) |
| `POST /api/drawings/:id/duplicate`  | Copy with a new id and the suffix “Copy”            |
| `DELETE /api/drawings/:id`          | Delete the drawing and its backup                   |

Errors use `{ "statusCode": 400, "message": "...", "error": "Bad Request" }`; missing drawings
return `404`, invalid payloads `400`. Server-owned fields (`id`, `createdAt`, `updatedAt`,
`version`) are never taken from the client.
