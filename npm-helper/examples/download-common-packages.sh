#!/bin/bash

# Example: Download common development packages for RH8
# This script demonstrates downloading a typical development environment

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
HELPER_DIR="$(dirname "$SCRIPT_DIR")/bin"

echo "Downloading common development packages for RH8..."
echo ""

"$HELPER_DIR/npm-cross-platform.sh" \
  --platform linux \
  --arch x64 \
  --no-strict-ssl \
  --bundle rh8-dev-environment \
  --verbose \
  typescript@latest \
  webpack@latest \
  webpack-cli@latest \
  eslint@latest \
  prettier@latest \
  jest@latest \
  express@latest \
  axios@latest \
  lodash@latest \
  moment@latest

echo ""
echo "✓ Download complete!"
echo "Bundle created at: downloads/rh8-dev-environment"
echo ""
echo "To install on RH8:"
echo "  1. Copy downloads/rh8-dev-environment to your RH8 system"
echo "  2. Run: cd rh8-dev-environment && chmod +x install.sh && ./install.sh"
