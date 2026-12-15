#!/usr/bin/env bash
set -eu

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export PLAYWRIGHT_BROWSERS_PATH=0

check_chromium_libraries() {
  local chromium_path libraries
  chromium_path=$(node --input-type=module -e 'import { chromium } from "playwright-chromium"; console.log(chromium.executablePath())') || return 1
  libraries=$(ldd "$chromium_path") || return 1
  if [[ "$libraries" == *"not found"* ]]; then
    printf '%s\n' "$libraries" | grep 'not found' >&2
    return 1
  fi
}

if ! check_chromium_libraries; then
  echo "Installing Chromium system dependencies for the API." >&2
  if ! timeout --kill-after=5s 90s env DEBIAN_FRONTEND=noninteractive \
    ./node_modules/.bin/playwright install-deps chromium || ! check_chromium_libraries; then
    echo "Chromium dependencies are unavailable. The API is starting with screenshot generation impaired." >&2
  fi
fi

exec node dist/index.js
