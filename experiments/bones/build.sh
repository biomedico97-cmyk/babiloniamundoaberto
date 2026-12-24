#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${BONES_WORK_DIR:-$ROOT/.bones-work}"
export PATH="$HOME/.blood/bin:$PATH"
command -v blood >/dev/null || { echo 'Install Blood 0.0.20 following upstream README first'; exit 1; }
if [ ! -d "$WORK/.git" ]; then git clone https://github.com/spacemandev-git/bones-games-engine.git "$WORK"; fi
cd "$WORK"
sh tools/fetch-native.sh
npm ci
npx playwright-core install chromium
blood pkg fetch
tools/blood check
if [ ! -d games/babilonia ]; then tools/bones new babilonia --kind third; fi
tools/build-web.sh babilonia
node tools/web-shot.mjs babilonia build/babilonia.png
printf 'Prototype output: %s/build/web/babilonia\n' "$WORK"
