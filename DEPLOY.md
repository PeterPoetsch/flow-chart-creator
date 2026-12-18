# Deploying FlowSketch on Hostinger

FlowSketch runs as **one Node.js process**: it serves the built UI and the API, and stores
drawings as JSON files. Hostinger offers two ways to run it:

| | Option A: Node.js web app (hPanel) | Option B: VPS |
|---|---|---|
| Plans | Business / Cloud web hosting | Any KVM VPS |
| Effort | A few form fields, deploys from GitHub | One setup script, SSH needed |
| Control | Hostinger manages Node and the proxy | Full control (PM2, Nginx, HTTPS) |
| Data | Must be stored outside the app folder (see below) | `/home/flowsketch/data` |

> **Accounts.** People sign in with passkeys; the admin invites them from `/admin/` (see the
> README). Set `APP_ORIGIN` to the exact public URL (`https://…`): passkeys only work on that
> domain, and they need HTTPS (except on `localhost`). Set `ADMIN_USER` and `ADMIN_PASSWORD`, or
> nobody can be invited. `/api/health` stays open for monitoring.

## Environment variables

| Variable | Production value | Notes |
|---|---|---|
| `APP_ORIGIN` | `https://flowsketch.example.com` | Exact public URL; passkeys are bound to this domain |
| `ADMIN_USER` | e.g. `admin` | Login for `/admin/`; set both or neither |
| `ADMIN_PASSWORD` | a long random password | (`BASIC_AUTH_*` from older setups still work here) |
| `DATA_DIR` | absolute path outside the app folder | Survives redeploys |
| `CORS_ORIGIN` | *(empty)* | Same-origin in production, CORS not needed |
| `PORT` | set by Hostinger / `3000` on a VPS | Socket paths are supported too |
| `HOST` | `127.0.0.1` | Try `0.0.0.0` only if the panel cannot reach the app |
| `TRUST_PROXY` | `1` | Number of proxies in front of the app |

Variables can also go in a `.env` file in the repository root (see `.env.example`); variables
set by the panel or shell take precedence. Never commit `.env`.

## Option A: Hostinger Node.js web app (hPanel)

1. Push this repository to GitHub (private is fine).
2. In hPanel: **Websites → Add Website → Node.js web app**, connect GitHub and pick the repository
   and branch.
3. Build settings:
   - **Framework preset:** Other (or Express)
   - **Node version:** 22.x (24.x also works)
   - **Package manager:** npm
   - **Build command:** `npm run build`, or **None** if the panel offers no choice: `npm install`
     runs the build anyway (`postinstall` script)
   - **Output directory:** leave empty (repository root), never `dist`
   - **Entry file:** `server.js`
4. **Environment variables:** add `APP_ORIGIN`, `ADMIN_USER`, `ADMIN_PASSWORD`, `DATA_DIR` and an empty
   `CORS_ORIGIN` (see the table). Do **not** set `NODE_ENV=production` for the build: the build
   needs the dev dependencies (Vite, TypeScript, Tailwind).
5. Click **Deploy**, open `https://your-domain/admin/`, log in, and invite yourself under
   **Users** to get a passkey for the normal app.

**Where to keep the data.** Redeploys may replace the app folder, so point `DATA_DIR` at a folder
in your hosting account's home directory, e.g. `/home/u123456789/flowsketch-data` (your user id is
shown in hPanel → File Manager / SSH details). After the first deploy, create a drawing,
redeploy, and confirm it is still there. Download that folder now and then as a backup.

**If it does not start:** check the build and runtime logs in the app dashboard. "Failed to
build" usually means a wrong build command or Node version below 22.12. A 502/503 after a
successful build usually means the entry file is wrong (it must be exactly `server.js`), or
the panel needs `HOST=0.0.0.0`.

## Option B: Hostinger VPS (Ubuntu)

1. Create a VPS with **Ubuntu 24.04** and point your domain's DNS **A record** at its IP.
2. The repository must be cloneable from the server: use a public repository, a
   [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys),
   or an HTTPS URL with a token.
3. SSH in as root and run:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/<owner>/<repo>/<branch>/deploy/setup-vps.sh
   bash setup-vps.sh flowsketch.example.com https://github.com/<owner>/<repo>.git
   ```

   (Or copy `deploy/setup-vps.sh` over with `scp`.) The script installs Node 22, PM2, Nginx and
   Certbot. It creates a `flowsketch` user, clones and builds the app, and writes `.env` with a
   random admin password, which it prints once, and `APP_ORIGIN=https://<domain>`. It then starts the app on boot, configures the
   firewall, and requests an HTTPS certificate.

4. Updating later:

   ```bash
   sudo -iu flowsketch
   cd app && bash deploy/update.sh
   ```

Useful commands: `pm2 logs flowsketch`, `pm2 status`, `pm2 reload flowsketch`.
Data lives in `/home/flowsketch/data`. Back it up with for example
`tar czf flowsketch-backup.tgz -C /home/flowsketch data`, or enable Hostinger's VPS snapshots.

Files used: `deploy/ecosystem.config.cjs` (PM2), `deploy/nginx-flowsketch.conf` (reverse proxy,
6 MB body limit), `deploy/setup-vps.sh`, `deploy/update.sh`.

## Checking a deployment

```bash
curl https://your-domain/api/health                       # {"status":"ok"} (no login needed)
curl -i https://your-domain/api/drawings                   # 401: drawings need a signed-in user
curl -u admin:password https://your-domain/admin/api/users # [] or your users
```

Run a single process only. Writes are serialised inside the process and passkey challenges
are kept in memory, so do not use PM2 cluster mode or several instances on the same data folder.

**Upgrading an existing installation:** add `APP_ORIGIN` to `.env` (the old `BASIC_AUTH_*`
variables now protect only `/admin/`; rename them to `ADMIN_*`). Existing drawings have no owner:
open `/admin/`, invite the users, and give each drawing to its owner with **Change owner…**.
