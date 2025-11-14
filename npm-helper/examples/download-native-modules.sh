#!/bin/bash

# Example: Download packages with native bindings for RH8
# This demonstrates automatic prebuild binary downloads

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
HELPER_DIR="$(dirname "$SCRIPT_DIR")/bin"

echo "Downloading packages with native modules for RH8..."
echo "These packages include prebuilt binaries for Linux x64"
echo ""

"$HELPER_DIR/npm-cross-platform.sh" \
  --platform linux \
  --arch x64 \
  --no-strict-ssl \
  --bundle native-modules \
  --verbose \
  sharp \
  bcrypt \
  sqlite3

echo ""
echo "✓ Download complete!"
echo "Bundle includes prebuilt binaries for RH8 Linux x64"
echo ""
echo "Packages downloaded:"
echo "  - sharp: Image processing library"
echo "  - bcrypt: Password hashing"
echo "  - sqlite3: SQLite database bindings"
echo ""
echo "To install on RH8:"
echo "  1. Copy downloads/native-modules to your RH8 system"
echo "  2. Run: cd native-modules && chmod +x install.sh && ./install.sh"
