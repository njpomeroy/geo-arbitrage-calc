#!/bin/sh
# Copy the app files to a local clone of the public repo, njpomeroy/geo-arbitrage-app.
# Usage (from the repo root):  sh tools/copy_to_app.sh ../geo-arbitrage-app
# Then commit and push in that clone. Docs, tests and tools stay in this private repo.
set -e
[ -d "$1/.git" ] || { echo "Give the folder of the geo-arbitrage-app clone."; exit 1; }
node tests/engine.test.js > /dev/null || { echo "Engine tests failed. Nothing was copied."; exit 1; }
mkdir -p "$1/data"
cp index.html script.js .nojekyll "$1/"
cp data/*.json "$1/data/"
for f in "$1"/data/*.json; do [ -e "data/$(basename "$f")" ] || echo "No longer used, remove it: $f"; done
echo "Copied. Now commit and push in $1"
