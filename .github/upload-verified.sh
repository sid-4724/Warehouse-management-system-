#!/usr/bin/env bash
set -euo pipefail
asset=$1
release_id=476901158
release=$(gh api "repos/$GITHUB_REPOSITORY/releases/$release_id")
jq -e '.tag_name == "v1.0.2"' <<< "$release" >/dev/null
gh release upload v1.0.2 "$asset" --repo "$GITHUB_REPOSITORY"
