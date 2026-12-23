#!/bin/sh
# Stage the site under /v1 and publish it. Pass --stage to stop before publishing,
# then preview with: python3 -m http.server 8061 --bind 127.0.0.1 --directory .stage
set -eu
cd "$(dirname "$0")/.."

rm -rf .stage
mkdir -p .stage/v1/assets/fonts .stage/v1/assets/work
cp index.html site.css site.js demos.js .stage/v1/
cp assets/initials.svg assets/anwarul-islam-resume.pdf assets/resume.md assets/verify.txt .stage/v1/assets/
cp assets/fonts/geist-latin.woff2 assets/fonts/geist-LICENSE.txt .stage/v1/assets/fonts/
cp assets/work/* .stage/v1/assets/work/
[ "${1:-}" = "--stage" ] && exit 0

wrangler deploy --config cloudflare/v1.jsonc
