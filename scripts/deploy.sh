#!/usr/bin/env bash
# Builds the interface here, copies the app to the Pi and restarts it there.
#   scripts/deploy.sh <pi-user>@<pi-host>
set -euo pipefail

target=${1:?usage: scripts/deploy.sh <ssh target>}
cd "$(dirname "$0")/.."

npm ci
npm run build

files=(server web-dist package.json Dockerfile .dockerignore compose.yml)
if [ -d power-scripts ]; then files+=(power-scripts); fi

# data/ and .env live only on the Pi.
rsync -a --delete --exclude data/ --exclude .env "${files[@]}" "$target:housemanager/"
# A data folder that Docker had to create would belong to root, and the app could not write it.
ssh "$target" 'cd ~/housemanager && mkdir -p data && docker compose up -d --build'
