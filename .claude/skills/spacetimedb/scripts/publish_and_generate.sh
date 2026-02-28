#!/usr/bin/env bash
# Publish the SpacetimeDB module and regenerate client bindings.
# Usage: ./publish_and_generate.sh [local|maincloud]
#   local     -> publish to local SpacetimeDB server
#   maincloud -> publish to maincloud (default)

set -euo pipefail

cd "$(dirname "$0")/../../.."

SERVER="${1:-maincloud}"

echo "==> Publishing module to ${SERVER}..."
if [ "$SERVER" = "local" ]; then
  pnpm spacetime:publish:local
else
  pnpm spacetime:publish
fi

echo ""
echo "==> Generating client bindings..."
pnpm spacetime:generate

echo ""
echo "==> Done! Module published and bindings regenerated."
