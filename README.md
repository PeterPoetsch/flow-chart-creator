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
| `DATA_DIR`    | `<repo>/data`            | Where drawings and accounts are stored          |
| `APP_ORIGIN`  | `http://localhost:5173,http://localhost:3000` | Public URL(s) of the app; passkeys are bound to its domain |
| `CORS_ORIGIN` | `http://localhost:5173`  | The only origin allowed by CORS                 |
| `STATIC_DIR`  | `<repo>/frontend/dist`   | Built frontend served at `/` (if it exists)     |
| `ADMIN_USER` / `ADMIN_PASSWORD` | *(off)* | Basic Auth login for the admin area at `/admin/` |
| `PASSKEY_RP_ID` | host of `APP_ORIGIN` | WebAuthn relying-party id (rarely needed) |
| `SESSION_SECRET` | random, in `DATA_DIR/auth` | Signs session cookies |
| `SESSION_TTL_DAYS` / `INVITE_TTL_HOURS` | `30` / `168` | Lifetime of sessions and invite links |
| `TRUST_PROXY` | `1`                      | Reverse proxies in front of the app             |

Settings can also be put in a `.env` file in the repository root (see `.env.example`).
`GET /api/health` returns `{"status":"ok"}` without a login.

### Accounts and passkeys

FlowSketch has no passwords and sends no email. People sign in with a **passkey**.

1. The admin opens **`/admin/`** (browser login with `ADMIN_USER` / `ADMIN_PASSWORD`), goes to
   **Users**, enters an email and clicks **Create invite link**.
2. The admin sends the link (`/#/invite/<token>`) to the person, for example in a chat. Only a
   hash of the token is stored. The link works once and expires after `INVITE_TTL_HOURS`.
3. The person opens the link and creates a passkey (Touch ID, Face ID, Windows Hello, phone,
   security key). After that they sign in at `/` with **Sign in with passkey**.

Each account sees only its own drawings. The admin area shows **every** drawing with its
owner, and can change a drawing's owner. A **new invite link** for an existing user lets them
add a passkey on another device or recover a lost one. **Sign out everywhere** ends all of their
sessions. Deleting a user keeps their drawings for the admin.

Drawings created before accounts existed have no owner. Only the admin sees them; use
**Change owner…** on a card to hand them over.

Accounts live in `DATA_DIR/auth/users.json`. Back it up together with the drawings. In
development, sign in at `http://localhost:5173` (passkeys work on `localhost` without HTTPS).
The admin UI is at `http://localhost:5173/admin/`; there only the admin API asks for the password.

### Import and export

- **Export JSON:** in the editor choose *Export → JSON file*, or *Export JSON* in a card's menu
  in the library. The file contains everything (nodes, positions, colors, connections) and can
  be imported again as a new drawing.
- **Import** (library → *Import*) creates a new drawing from:
  - **JSON:** a FlowSketch export, or the simpler format an AI writes (nodes without
    positions, edges as `from`/`to`). Missing positions are laid out automatically.
  - **Mermaid:** a `flowchart` / `graph` (also inside a Markdown ```` ```mermaid ```` block).
    `{…}` becomes a Decision, `([…])` / `((…))` a Start or End, anything else a Step. Labels on
    a Decision's arrows decide Yes/No. Styling, classes and subgraph frames are ignored.
  - **From an image:** copy or download a Markdown prompt. Give it to an AI assistant that can
    read images, together with a photo or screenshot of a diagram, then paste the JSON it
    returns on the JSON tab.
- The import repairs what it can (unknown types become Steps, arrows into a Start make it a
  Step, too many Decision exits, broken references) and lists every change before importing.

## Tests

```bash
npm test               # backend (node:test + supertest) and frontend (Vitest) unit tests
npm run build && npm run test:smoke   # Playwright smoke test against the production build
```

The smoke test needs a Playwright Chromium (`npx playwright install chromium`), or set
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
