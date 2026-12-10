#!/usr/bin/env bash
set -euo pipefail
asset=$1
tag=v1.0.3
if ! gh release view "$tag" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
  gh release create "$tag" --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --draft --title "Warehouse MS 1.0.3 for Windows" --notes-file .github/release-notes.md
fi
gh release upload "$tag" "$asset" --repo "$GITHUB_REPOSITORY"
