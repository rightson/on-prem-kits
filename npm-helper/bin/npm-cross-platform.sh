#!/bin/bash

# Cross-Platform NPM Package Downloader for Linux/Mac
#
# Downloads NPM packages for a target platform (e.g., RH8/Linux) while running on another platform.
# Handles self-signed SSL certificates and platform-specific binaries.

set -e

# Default values
PLATFORM="linux"
ARCH="x64"
LIBC="glibc"
REGISTRY="https://registry.npmjs.org"
DOWNLOAD_DIR=""
NO_STRICT_SSL=false
GLOBAL=false
BUNDLE=""
LIST=false
VERBOSE=false
PACKAGES=()

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
LIB_DIR="$(dirname "$SCRIPT_DIR")/lib"
MAIN_SCRIPT="$LIB_DIR/npm-cross-platform.js"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Print usage
usage() {
    cat << EOF
Cross-Platform NPM Package Downloader

Usage: $(basename "$0") [options] <packages...>

Options:
  --platform <platform>     Target platform (default: linux)
  --arch <arch>             Target architecture (default: x64)
  --libc <libc>             Target libc (default: glibc)
  --registry <url>          NPM registry URL (default: https://registry.npmjs.org)
  --download-dir <path>     Download directory (default: ./downloads)
  --no-strict-ssl           Disable SSL certificate validation
  --global                  Install packages globally to custom prefix
  --bundle <name>           Create offline installation bundle
  --list                    List downloaded packages
  --verbose, -v             Verbose output
  --help, -h                Show this help

Examples:
  # Download packages for RH8 (Linux x64)
  $(basename "$0") --platform linux --arch x64 express lodash

  # Download with self-signed certificates
  $(basename "$0") --no-strict-ssl --platform linux typescript

  # Create offline bundle
  $(basename "$0") --platform linux --bundle my-bundle express typescript

  # List downloaded packages
  $(basename "$0") --list
EOF
    exit 0
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --platform)
            PLATFORM="$2"
            shift 2
            ;;
        --arch)
            ARCH="$2"
            shift 2
            ;;
        --libc)
            LIBC="$2"
            shift 2
            ;;
        --registry)
            REGISTRY="$2"
            shift 2
            ;;
        --download-dir)
            DOWNLOAD_DIR="$2"
            shift 2
            ;;
        --no-strict-ssl)
            NO_STRICT_SSL=true
            shift
            ;;
        --global)
            GLOBAL=true
            shift
            ;;
        --bundle)
            BUNDLE="$2"
            shift 2
            ;;
        --list)
            LIST=true
            shift
            ;;
        --verbose|-v)
            VERBOSE=true
            shift
            ;;
        --help|-h)
            usage
            ;;
        *)
            PACKAGES+=("$1")
            shift
            ;;
    esac
done

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js is not installed or not in PATH${NC}" >&2
    exit 1
fi

# Check if main script exists
if [ ! -f "$MAIN_SCRIPT" ]; then
    echo -e "${RED}Error: Main script not found at: $MAIN_SCRIPT${NC}" >&2
    exit 1
fi

# Build command arguments
ARGS=()

if [ -n "$PLATFORM" ]; then
    ARGS+=("--platform" "$PLATFORM")
fi

if [ -n "$ARCH" ]; then
    ARGS+=("--arch" "$ARCH")
fi

if [ -n "$LIBC" ]; then
    ARGS+=("--libc" "$LIBC")
fi

if [ -n "$REGISTRY" ]; then
    ARGS+=("--registry" "$REGISTRY")
fi

if [ -n "$DOWNLOAD_DIR" ]; then
    ARGS+=("--download-dir" "$DOWNLOAD_DIR")
else
    DOWNLOAD_DIR="$(dirname "$SCRIPT_DIR")/downloads"
fi

if [ "$NO_STRICT_SSL" = true ]; then
    ARGS+=("--no-strict-ssl")
fi

if [ "$GLOBAL" = true ]; then
    ARGS+=("--global")
fi

if [ -n "$BUNDLE" ]; then
    ARGS+=("--bundle" "$BUNDLE")
fi

if [ "$LIST" = true ]; then
    ARGS+=("--list")
fi

if [ "$VERBOSE" = true ]; then
    ARGS+=("--verbose")
fi

# Add packages
ARGS+=("${PACKAGES[@]}")

# Display configuration
if [ "$VERBOSE" = true ] || [ "$LIST" = false ]; then
    echo ""
    echo -e "${CYAN}Cross-Platform NPM Package Downloader${NC}"
    echo -e "${CYAN}$(printf '=%.0s' {1..50})${NC}"
    echo -e "${YELLOW}Target Platform: $PLATFORM-$ARCH${NC}"
    echo -e "${YELLOW}Download Directory: $DOWNLOAD_DIR${NC}"
    echo -e "${YELLOW}Registry: $REGISTRY${NC}"
    if [ "$NO_STRICT_SSL" = true ]; then
        echo -e "${YELLOW}Strict SSL: false${NC}"
    else
        echo -e "${YELLOW}Strict SSL: true${NC}"
    fi
    if [ ${#PACKAGES[@]} -gt 0 ]; then
        echo -e "${YELLOW}Packages: ${PACKAGES[*]}${NC}"
    fi
    echo -e "${CYAN}$(printf '=%.0s' {1..50})${NC}"
    echo ""
fi

# Execute the Node.js script
node "$MAIN_SCRIPT" "${ARGS[@]}"

EXIT_CODE=$?

if [ $EXIT_CODE -ne 0 ]; then
    echo -e "${RED}Command failed with exit code: $EXIT_CODE${NC}" >&2
    exit $EXIT_CODE
fi

# Display completion message
if [ "$LIST" = false ] && [ ${#PACKAGES[@]} -gt 0 ]; then
    echo ""
    echo -e "${GREEN}Download complete!${NC}"

    if [ -n "$BUNDLE" ]; then
        BUNDLE_PATH="$DOWNLOAD_DIR/$BUNDLE"
        echo -e "${GREEN}Bundle created at: $BUNDLE_PATH${NC}"
        echo ""
        echo -e "${CYAN}To install on target RH8 system:${NC}"
        echo -e "${NC}  1. Copy the bundle directory to the target system${NC}"
        echo -e "${NC}  2. Run: cd $BUNDLE && chmod +x install.sh && ./install.sh${NC}"
    else
        echo -e "${GREEN}Packages downloaded to: $DOWNLOAD_DIR${NC}"
        echo ""
        echo -e "${CYAN}To install on target system:${NC}"
        echo -e "${NC}  npm install -g <package-file>.tgz${NC}"
    fi
    echo ""
fi
