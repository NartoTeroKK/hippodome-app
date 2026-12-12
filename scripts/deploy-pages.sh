#!/usr/bin/env bash
# Builds the PWA and publishes dist/ to the gh-pages branch.
# GitHub Pages then serves that branch (Settings → Pages → Deploy from a branch).
#
# Why not GitHub Actions: this repository uses SHA-256 object format, which
# actions/checkout does not support (the workflow fails before building).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

REMOTE="${REMOTE:-git@github.com:NartoTeroKK/hippodome-app.git}"
BRANCH="${BRANCH:-gh-pages}"

npm run build

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -r dist/. "$TMP"/

cd "$TMP"
git init -q --object-format=sha256
git add -A
git -c user.name="NartoTeroKK" -c user.email="marcoperzzi00@gmail.com" \
  commit -qm "deploy $(date -Iseconds)"
git remote add origin "$REMOTE"
git push -f origin "HEAD:${BRANCH}"

echo
echo "Published dist/ to ${BRANCH}."
echo "Enable Pages once: repo → Settings → Pages → Source: Deploy from a branch"
echo "→ Branch: ${BRANCH} → folder / (root) → Save."
