#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
test -f wrangler.toml || { echo 'Configure wrangler.toml a partir de wrangler.example.toml.' >&2; exit 1; }
if grep -q '00000000-0000-0000-0000-000000000000' wrangler.toml; then
  echo 'Use o ID real do D1 em wrangler.toml.' >&2
  exit 1
fi
npm run build
npx wrangler pages deploy dist --project-name "${PROJECT_NAME:-cloud-infra-roadmap}" --branch cloudflare-pages
