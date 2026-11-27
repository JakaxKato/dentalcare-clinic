#!/usr/bin/env bash
# Run as the deploy user on the VPS from a reviewed checkout.
# Optional argument: fast-forward the current branch before deploying.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [[ "$(id -u)" == 0 ]]; then
  echo 'Run deploy.sh as the deploy user, without sudo.' >&2
  exit 1
fi

if [[ ! -s server/.env ]]; then
  echo 'Configure server/.env before starting the API.' >&2
  exit 1
fi

if [[ ! -w /var/log/dentalcare ]]; then
  echo 'Create /var/log/dentalcare and give the deploy user write access.' >&2
  exit 1
fi

for tool in node npm pm2 curl; do
  command -v "$tool" >/dev/null || { echo "Missing tool: $tool" >&2; exit 1; }
done

if [[ $# -gt 0 ]]; then
  branch="$1"
  if [[ "$(git branch --show-current)" != "$branch" ]] || [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
    echo "Use a clean checkout of $branch before updating." >&2
    exit 1
  fi
  git pull --ff-only origin "$branch"
fi

npm ci --prefix server --omit=dev
pm2 startOrReload deploy/ecosystem.config.js --update-env

for attempt in {1..30}; do
  if curl --fail --silent --max-time 3 http://127.0.0.1:5000/api/health \
    | node -e 'const h = JSON.parse(require("node:fs").readFileSync(0, "utf8") || "null"); process.exit(h?.success === true && h.database === "connected" ? 0 : 1);'; then
    pm2 save
    echo 'DentalCare API is ready and connected to MongoDB.'
    exit 0
  fi
  sleep 2
done

echo 'DentalCare API did not become ready. Check pm2 logs dentalcare-api --lines 30 --nostream.' >&2
exit 1
