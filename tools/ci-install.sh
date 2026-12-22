#!/usr/bin/env bash
# Invoked inside the Linux Playwright container, in the mounted checkout.
set -euo pipefail
marker=node_modules/.ci-local-ready
lock=$(sha256sum package-lock.json)
runtime=$(node -p '[process.version, process.platform, process.arch].join("-")')
npm_version=$(npm --version)
key="$lock|${CI_IMAGE:?}|$runtime|$npm_version"
if [[ -f $marker && $(cat "$marker") == "$key" && -x node_modules/.bin/playwright ]] &&
   npm ls --depth=0 >/dev/null 2>&1; then
  echo "Using verified container dependencies"
else
  rm -f "$marker"
  npm ci --no-audit --no-fund
  printf '%s\n' "$key" > "$marker"
fi
