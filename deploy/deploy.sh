#!/usr/bin/env bash
# Pull a published image and swap the container onto it.
#   ./deploy.sh            -> latest
#   ./deploy.sh <git-sha>  -> that exact build (also how you roll back)
set -euo pipefail
cd "$(dirname "$0")"
# GitHub Actions calls this through a forced-command key, so the tag arrives here.
export PRISMA_TAG="${1:-${SSH_ORIGINAL_COMMAND:-latest}}"
[[ "$PRISMA_TAG" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "bad tag" >&2; exit 1; }
docker compose pull app
docker compose up -d app
docker image prune -f --filter "until=168h" >/dev/null 2>&1 || true
docker compose ps
echo "Deployed $PRISMA_TAG"
