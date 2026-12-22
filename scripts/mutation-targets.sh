#!/usr/bin/env bash
# Comma-separated logic files a PR must leave without surviving mutants: every changed
# source file plus the source each changed test is named after, or every source it imports
# when none shares its name. Left out, because they paint or
# touch the DOM / WebGL / WebAudio: the entry point, the translation tables and the
# explicit list below. Their pure rules live in sibling modules, which are mutated.
set -euo pipefail
base="$1"

# Paint, DOM and Web Audio code, excluded by name rather than guessed from its contents.
excluded='^src/main\.ts$|^src/locales/|^src/render/(scene|scenery|terrain|wheelMesh)\.ts$|^src/audio/audio\.ts$|^src/game/game\.ts$|^src/ui/(hud|levelSelect|drawBox|startFailure|localStorageStore)\.ts$'

resolve() {
  local p="$1"
  for c in "$p" "$p.ts" "$p/index.ts"; do [ -f "$c" ] && { echo "$c"; return; }; done
}

own_source() {
  local name sources
  name="$(basename "$1")"
  sources="$(cat)"
  grep -E "(^|/)${name%%.*}\.ts$" <<<"$sources" || echo "$sources"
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
          done |
          own_source "$f"
        ;;
      *) [ -f "$f" ] && echo "$f" ;;
    esac
  done |
  { grep -E '^src/.*\.ts$' || true; } |
  { grep -vE "\.d\.ts$|$excluded" || true; } |
  sort -u | paste -sd, -
