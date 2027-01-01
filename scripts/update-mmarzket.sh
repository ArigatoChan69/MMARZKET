#!/usr/bin/env bash
set -euo pipefail

# MMARZKET Manual Update Workflow (Linux / macOS)
# Usage:
#   ./scripts/update-mmarzket.sh                 # Refresh full universe + preview
#   ./scripts/update-mmarzket.sh --publish       # Also publish validated snapshot & build

PUBLISH=false
EXTRA_ARGS=()
for arg in "$@"; do
  if [[ "$arg" == "--publish" ]]; then
    PUBLISH=true
  else
    EXTRA_ARGS+=("$arg")
  fi
done

echo "==> Step 1: Checking providers & refreshing private research database..."
pnpm refresh "${EXTRA_ARGS[@]}"

echo "==> Step 2: Reviewing publication preview diff..."
pnpm preview:update

if [[ "$PUBLISH" == "true" ]]; then
  echo "==> Step 3: Validating and atomically publishing public snapshot..."
  pnpm publish:snapshot
  pnpm validate
  echo "==> Step 4: Building static web app..."
  pnpm build:gh-pages
  echo "Done! Review 'git status' and 'git diff' before committing and pushing to GitHub."
else
  echo "Staged preview ready. Run './scripts/update-mmarzket.sh --publish' or 'pnpm publish:snapshot' when satisfied."
fi
