#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PICKET_REPO="${PICKET_REPO:-$ROOT_DIR/../Picket}"

if [ ! -f "$PICKET_REPO/package.json" ]; then
  printf 'Picket repository not found: %s\n' "$PICKET_REPO" >&2
  exit 1
fi

pnpm --dir "$PICKET_REPO" web-demo:build
rm -rf "$ROOT_DIR/public/picket-demo"
mkdir -p "$ROOT_DIR/public/picket-demo"
cp -R "$PICKET_REPO/dist-web-demo/." "$ROOT_DIR/public/picket-demo/"

COMMIT="$(git -C "$PICKET_REPO" rev-parse HEAD)"
VERSION="$(node -p "require('$PICKET_REPO/package.json').version")"
if [ -n "$(git -C "$PICKET_REPO" status --porcelain)" ]; then
  DIRTY=true
else
  DIRTY=false
fi
printf '{\n  "sourceCommit": "%s",\n  "sourceDirty": %s,\n  "picketVersion": "%s",\n  "entry": "web-demo/index.html"\n}\n' "$COMMIT" "$DIRTY" "$VERSION" > "$ROOT_DIR/public/picket-demo/build-info.json"
