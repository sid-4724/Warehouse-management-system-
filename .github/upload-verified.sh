#!/usr/bin/env bash
set -euo pipefail
asset=$1
release_id=476436331
release=$(gh api "repos/$GITHUB_REPOSITORY/releases/$release_id")
jq -e '.tag_name == "v1.0.1-verified"' <<< "$release" >/dev/null
gh release upload v1.0.1-verified "$asset" --repo "$GITHUB_REPOSITORY"
