// Builds the app right after `npm install`, so hosting panels without a build-command
// setting (e.g. Hostinger "Node.js web app") still get backend/dist and frontend/dist.
// Skip it with FLOWSKETCH_SKIP_BUILD=1 (e.g. for quick local installs).
import { spawnSync } from 'node:child_process';

if (process.env.FLOWSKETCH_SKIP_BUILD === '1') {
  console.log('[flowsketch] FLOWSKETCH_SKIP_BUILD=1, skipping build.');
  process.exit(0);
}

console.log('[flowsketch] Building frontend and backend (postinstall)...');
const result = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' });
if (result.status !== 0) {
  console.error('[flowsketch] Build failed. Dev dependencies (Vite, TypeScript) must be installed: do not set NODE_ENV=production for the install.');
  process.exit(result.status ?? 1);
}
