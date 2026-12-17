#!/usr/bin/env bash
# Deploy the latest code on the VPS. Run as the app user:  bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
npm ci
npm run build
pm2 reload flowsketch
sleep 2
curl -fsS http://127.0.0.1:${PORT:-3000}/api/health && echo " – updated"
