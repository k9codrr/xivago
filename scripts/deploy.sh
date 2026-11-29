#!/usr/bin/env bash
# Production deploy for the VPS (see deployment.md). Run from /var/www/xivago:
#   bash scripts/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

echo "==> Pulling main"
git checkout main
git pull --ff-only origin main

echo "==> Installing dependencies"
pnpm install --frozen-lockfile

echo "==> Database schema (additive) + Prisma client"
pnpm --filter @slotbook/db push
pnpm --filter @slotbook/db run generate

echo "==> Building web"
NODE_OPTIONS="--max-old-space-size=2048" pnpm --filter @slotbook/web build

echo "==> Restarting"
pm2 restart xivago-web xivago-realtime
pm2 save >/dev/null

if ! grep -q '^GIPHY_API_KEY=' .env 2>/dev/null; then
  echo "NOTE: GIPHY_API_KEY is not in .env - GIF search will only show the built-in GIFs."
  echo "      Add it with: nano .env   then run: pm2 restart xivago-web --update-env"
fi

echo "==> Done. Recent logs:"
pm2 logs xivago-web --lines 20 --nostream
