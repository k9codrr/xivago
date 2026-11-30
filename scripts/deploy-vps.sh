#!/usr/bin/env bash
# Deploy the committed HEAD of the current branch to the production VPS
# (xivago-prod, 103.127.30.29). Run from the repo root on your PC:
#   bash scripts/deploy-vps.sh
# Needs the "xivago" host in ~/.ssh/config (key: ~/.ssh/xivago_vps_ed25519).
# The server keeps its own .env (local PostgreSQL); it is never overwritten.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! git diff --quiet -- . ':!apps/web/tsconfig.tsbuildinfo'; then
  echo "Commit your changes first (only committed code is deployed)." >&2
  exit 1
fi
REV=$(git rev-parse --short HEAD)
TMP=$(mktemp -d)
git archive --format=tar.gz -o "$TMP/app.tgz" HEAD
echo "==> Uploading $REV"
scp -q "$TMP/app.tgz" xivago:/tmp/app.tgz
rm -rf "$TMP"

ssh xivago "REV=$REV bash -s" <<'REMOTE'
set -euo pipefail
cd /var/www/xivago
/usr/local/bin/xivago-db-backup
tar xzf /tmp/app.tgz && rm /tmp/app.tgz
cp .env apps/web/.env && cp .env packages/db/.env
pnpm install --frozen-lockfile
pnpm --filter @slotbook/db run generate
(cd packages/db && npx prisma db push --skip-generate)
NODE_OPTIONS="--max-old-space-size=2560" pnpm --filter @slotbook/web build
pm2 restart xivago-web xivago-realtime --update-env
pm2 save >/dev/null
echo "$REV" > DEPLOYED_COMMIT
sleep 5
curl -fsS http://127.0.0.1:3000/api/version && echo
echo "==> Deployed $REV"
REMOTE
