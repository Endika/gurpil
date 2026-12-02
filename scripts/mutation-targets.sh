#!/usr/bin/env bash
# Comma-separated logic files a PR must leave without surviving mutants: every changed
# source file plus every source a changed test imports. The entry point, the translation
# tables and any module that touches the DOM stay out; such a module keeps its pure logic
# in one of its own.
set -euo pipefail
base="$1"

resolve() {
  local p="$1"
  for c in "$p" "$p.ts" "$p/index.ts"; do [ -f "$c" ] && { echo "$c"; return; }; done
}

# A deleted test counts too, through the imports it had on the base branch.
# A moved test does not: relocating it changes nothing about what it kills.
git diff --name-only --find-renames --diff-filter=AMD "$base"...HEAD -- src tests |
  while read -r f; do
    case "$f" in
      tests/*.test.ts)
        { [ -f "$f" ] && cat "$f" || git show "$base:$f"; } |
          grep -oE "from '[^']+'" | sed -E "s/from '(.*)'/\1/" |
          while read -r spec; do
            case "$spec" in
              .*) resolve "$(realpath -m --relative-to=. "$(dirname "$f")/$spec")" ;;
            esac
          done
        ;;
      *) [ -f "$f" ] && echo "$f" ;;
    esac
  done |
  { grep -E '^src/.*\.ts$' || true; } |
  { grep -vE '\.d\.ts$|^src/main\.ts$|^src/locales/' || true; } |
  while read -r f; do grep -qE 'document\.|querySelector|addEventListener|window\.' "$f" || echo "$f"; done |
  sort -u | paste -sd, -
