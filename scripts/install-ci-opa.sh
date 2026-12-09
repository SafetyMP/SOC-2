#!/usr/bin/env bash
# Install the pinned Linux policy runtime on a GitHub-hosted runner.
set -euo pipefail
binary=$(mktemp)
trap 'rm -f "$binary"' EXIT
curl -fsSL -o "$binary" https://github.com/open-policy-agent/opa/releases/download/v1.20.2/opa_linux_amd64_static
echo "69da5179ee403d10fa11bab6cfb4ffb0d23dba5f9b682fa977db772a1da5670f  $binary" | sha256sum -c -
sudo install -m 0755 "$binary" /usr/local/bin/opa
opa version
