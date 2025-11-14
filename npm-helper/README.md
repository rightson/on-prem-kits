# NPM Cross-Platform Helper

A powerful tool for downloading NPM packages for different target platforms while running on a different host platform. Specifically designed for preparing packages for offline on-premises environments.

## Features

- **Cross-Platform Downloads**: Download packages for RH8 (Linux) while running on Windows, or vice versa
- **Prebuild Support**: Automatically detects and downloads prebuilt native binaries for the target platform
- **Self-Signed SSL Certificates**: Handle self-signed SSL certificates in enterprise environments
- **Offline Bundles**: Create complete offline installation bundles with all dependencies
- **Multiple Platform Support**: RH8, Ubuntu 22.04, Windows 11, macOS (Intel & ARM)
- **Global Package Installation**: Download and install global npm packages for target platforms

## Requirements

- Node.js (v14 or higher)
- npm (comes with Node.js)

## Installation

```bash
cd npm-helper
npm install
```

## Usage

### Windows (PowerShell)

```powershell
# Download packages for RH8
.\bin\npm-cross-platform.ps1 -Platform linux -Arch x64 -Packages express,lodash,typescript

# Download with self-signed certificates
.\bin\npm-cross-platform.ps1 -NoStrictSSL -Platform linux -Packages typescript

# Create offline bundle
.\bin\npm-cross-platform.ps1 -Platform linux -Bundle my-bundle -Packages express,typescript,webpack
```

### Linux/Mac (Bash)

```bash
# Download packages for RH8
./bin/npm-cross-platform.sh --platform linux --arch x64 express lodash typescript

# Download with self-signed certificates
./bin/npm-cross-platform.sh --no-strict-ssl --platform linux typescript

# Create offline bundle
./bin/npm-cross-platform.sh --platform linux --bundle my-bundle express typescript webpack
```

### Node.js Direct

```bash
# Download packages
node lib/npm-cross-platform.js --platform linux --arch x64 express lodash

# Create bundle
node lib/npm-cross-platform.js --platform linux --bundle my-bundle express typescript

# List downloaded packages
node lib/npm-cross-platform.js --list
```

## Command Line Options

| Option | Description | Default |
|--------|-------------|---------|
| `--platform` | Target platform (linux, win32, darwin) | linux |
| `--arch` | Target architecture (x64, arm64) | x64 |
| `--libc` | Target libc (glibc, musl) | glibc |
| `--node <version>` | Target Node.js version | current |
| `--registry <url>` | NPM registry URL | https://registry.npmjs.org |
| `--download-dir <path>` | Download directory | ./downloads |
| `--no-strict-ssl` | Disable SSL certificate validation | false |
| `--global` | Install packages globally to custom prefix | false |
| `--bundle <name>` | Create offline installation bundle | - |
| `--list` | List downloaded packages | false |
| `--verbose` / `-v` | Verbose output | false |

## Common Use Cases

### 1. Download Packages for RH8 from Windows

```powershell
# On Windows 11
.\bin\npm-cross-platform.ps1 `
  -Platform linux `
  -Arch x64 `
  -NoStrictSSL `
  -Bundle rh8-packages `
  -Packages typescript,webpack,express,lodash
```

This creates a bundle in `downloads/rh8-packages/` with:
- All package tarballs
- Prebuilt native binaries for Linux x64
- Installation scripts for Linux

### 2. Handle Self-Signed Certificates

```bash
# Disable SSL verification for corporate proxies
./bin/npm-cross-platform.sh \
  --no-strict-ssl \
  --platform linux \
  express
```

### 3. Download Packages with Native Modules

The tool automatically detects packages using `prebuild-install` or similar mechanisms and downloads the correct prebuilt binaries:

```bash
# These packages have native modules
./bin/npm-cross-platform.sh \
  --platform linux \
  --arch x64 \
  --bundle native-modules \
  sharp bcrypt sqlite3
```

### 4. Create Complete Offline Bundle

```bash
# Download everything needed for offline installation
./bin/npm-cross-platform.sh \
  --platform linux \
  --bundle complete-dev-env \
  typescript webpack webpack-cli \
  eslint prettier jest \
  express lodash axios
```

Then copy the `downloads/complete-dev-env/` directory to the target RH8 system.

## Installing on Target System

### Linux (RH8, Ubuntu)

```bash
# Extract bundle and install
cd complete-dev-env
chmod +x install.sh
./install.sh
```

Or manually install individual packages:

```bash
npm install -g packages/express-4.18.2.tgz
```

### Windows

```powershell
# Run installation script
cd complete-dev-env
.\install.ps1
```

## Prebuild Binary Support

The tool automatically handles packages with native bindings:

### Supported Mechanisms

1. **prebuild-install**: Detects and downloads from GitHub releases
2. **node-gyp**: Downloads platform-specific binaries
3. **Binary configuration**: Uses `package.json` binary field

### Example Packages with Native Bindings

- `sharp`: Image processing
- `bcrypt`: Password hashing
- `sqlite3`: Database
- `node-sass`: CSS preprocessing
- `canvas`: HTML5 Canvas
- `@serialport/bindings`: Serial port communication

### How It Works

1. Downloads the package tarball
2. Extracts and analyzes `package.json`
3. Detects prebuild configuration
4. Downloads prebuilt binaries for target platform
5. Packages everything for offline installation

## Configuration

Create a custom configuration file:

```json
{
  "targetPlatform": "linux",
  "targetArch": "x64",
  "targetLibc": "glibc",
  "registry": "https://registry.npmjs.org",
  "strictSSL": false,
  "verbose": true
}
```

Use with:

```bash
node lib/npm-cross-platform.js \
  --config custom-config.json \
  express
```

## Troubleshooting

### SSL Certificate Errors

If you encounter SSL certificate errors with self-signed certificates:

```bash
# Use --no-strict-ssl flag
./bin/npm-cross-platform.sh --no-strict-ssl express
```

### Prebuild Download Failures

If prebuilt binaries are not available:

1. Check the package's GitHub releases
2. Verify the platform/arch combination is supported
3. Try building from source on the target system

### Network Issues Behind Proxy

Set npm proxy configuration:

```bash
npm config set proxy http://proxy.company.com:8080
npm config set https-proxy http://proxy.company.com:8080
```

Then run the tool normally.

## Directory Structure

```
downloads/
├── express-4.18.2.tgz          # Package tarballs
├── lodash-4.17.21.tgz
├── typescript-5.0.0.tgz
├── prebuilds/                  # Prebuilt binaries
│   ├── sharp/
│   └── bcrypt/
└── my-bundle/                  # Offline bundle
    ├── packages/               # All package tarballs
    ├── prebuilds/              # Prebuilt binaries
    ├── install.sh              # Linux installation script
    ├── install.ps1             # Windows installation script
    └── bundle-metadata.json    # Bundle information
```

## Advanced Usage

### Using as a Library

```javascript
const NpmCrossPlatformHelper = require('./lib/npm-cross-platform');

const helper = new NpmCrossPlatformHelper({
  targetPlatform: 'linux',
  targetArch: 'x64',
  downloadDir: './my-downloads',
  strictSSL: false,
  verbose: true
});

// Download packages
await helper.downloadPackage('express');

// Process with prebuilds
const result = await helper.processPackageWithPrebuilds('sharp');
console.log(`Has prebuilds: ${result.hasPrebuild}`);

// Create bundle
await helper.createOfflineBundle(['express', 'typescript'], 'my-bundle');
```

### Custom Prebuild Handling

```javascript
// Check if package uses prebuilds
const packageJson = await helper.extractPackageJson('./express-4.18.2.tgz');
const usesPrebuilds = helper.usesPrebuildInstall(packageJson);

// Get prebuild URL
if (usesPrebuilds) {
  const url = helper.getPrebuildUrl(packageJson);
  console.log('Prebuild URL:', url);
}
```

## Platform Support Matrix

| Source Platform | Target Platform | Status |
|----------------|-----------------|--------|
| Windows 11 | RH8 Linux | ✅ Supported |
| Windows 11 | Ubuntu 22.04 | ✅ Supported |
| Ubuntu 22.04 | RH8 Linux | ✅ Supported |
| Ubuntu 22.04 | Windows 11 | ✅ Supported |
| macOS | RH8 Linux | ✅ Supported |
| Any | Any | ✅ Supported |

## Best Practices

1. **Always test on target platform**: After downloading, test installation on actual target system
2. **Use bundles for multiple packages**: More efficient than individual downloads
3. **Include dev dependencies**: Don't forget build tools if needed on target
4. **Verify prebuilds**: Check that native modules work on target platform
5. **Document versions**: Keep track of downloaded package versions

## Examples

### Complete Development Environment for RH8

```bash
./bin/npm-cross-platform.sh \
  --platform linux \
  --arch x64 \
  --no-strict-ssl \
  --bundle rh8-dev-env \
  --verbose \
  typescript@latest \
  webpack@latest \
  webpack-cli@latest \
  eslint@latest \
  prettier@latest \
  jest@latest \
  express@latest \
  axios@latest \
  lodash@latest
```

### Specific Native Modules Bundle

```bash
./bin/npm-cross-platform.sh \
  --platform linux \
  --bundle native-modules \
  sharp@latest \
  bcrypt@latest \
  sqlite3@latest \
  canvas@latest
```

## License

MIT

## Contributing

Contributions welcome! Please submit issues and pull requests.

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review existing issues on GitHub
3. Create a new issue with detailed information

## Related Tools

- [npm](https://www.npmjs.com/) - Node package manager
- [prebuild](https://github.com/prebuild/prebuild) - Build prebuilt binaries
- [node-gyp](https://github.com/nodejs/node-gyp) - Node.js native addon build tool
