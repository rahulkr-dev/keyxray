#!/usr/bin/env bash
# Runs the end-to-end tests in Playwright's Docker image, which bundles every
# browser's system libraries (WebKit needs some that dev machines often lack).
# The production build is served from this machine; the container drives browsers.
# Extra arguments go to `playwright test`, e.g. `--project=webkit`.
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(node -p "JSON.parse(require('fs').readFileSync('node_modules/@playwright/test/package.json')).version")

npm run build
# Own process group, so cleanup stops wrangler and its workerd child together.
# Ignoring .env keeps tests away from the real services configured for local development.
CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false setsid npm run preview >/dev/null 2>&1 &
preview=$!
trap 'kill -- -"$preview" 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
	curl -s -o /dev/null http://localhost:4173/ && break
	sleep 1
done

# Two workers: more starves the browsers of CPU inside the container.
docker run --rm --network host --ipc host --user "$(id -u):$(id -g)" -e HOME=/tmp \
	-v "$PWD":/work -w /work "mcr.microsoft.com/playwright:v${version}-noble" \
	npx playwright test --workers=2 "$@"
