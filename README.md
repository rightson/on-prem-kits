# On-Premises Kits

A collection of tools for downloading and preparing software packages for offline on-premises environments without internet access or proxy.

## Overview

This repository contains tools designed to help you prepare packages and dependencies for deployment in air-gapped or restricted network environments. The primary use case is downloading packages on a machine with internet access (client) and then transferring them to an isolated on-premises environment.

**Default Target OS:** Red Hat Enterprise Linux 8 (RH8)
**Default Client OS:** Ubuntu 22.04 or Windows 11 with self-signed SSL certificates

## Tools

### 1. NPM Cross-Platform Helper

Download NPM packages for different target platforms while running on a different host platform. Includes support for native modules and prebuilt binaries.

**Location:** [`npm-helper/`](./npm-helper/)

**Features:**
- Download NPM packages for RH8 while running on Windows
- Automatic detection and download of prebuilt native binaries
- Support for self-signed SSL certificates
- Create complete offline installation bundles
- Cross-platform support (Windows, Linux, macOS)

**Quick Start:**

```bash
# On Windows
cd npm-helper
npm install
.\bin\npm-cross-platform.ps1 -NoStrictSSL -Platform linux -Bundle rh8-bundle -Packages express,typescript,webpack

# On Linux/Mac
cd npm-helper
npm install
./bin/npm-cross-platform.sh --no-strict-ssl --platform linux --bundle rh8-bundle express typescript webpack
```

See the [NPM Helper README](./npm-helper/README.md) for detailed documentation.

## Common Use Cases

### Scenario 1: Download Packages on Windows for RH8 Deployment

You have a Windows 11 laptop with internet access and need to install NPM packages on an air-gapped RH8 server.

```powershell
# On Windows 11 with internet
cd npm-helper
.\bin\npm-cross-platform.ps1 `
  -Platform linux `
  -Arch x64 `
  -NoStrictSSL `
  -Bundle production-packages `
  -Packages express,lodash,typescript,webpack
```

Transfer `npm-helper/downloads/production-packages/` to RH8 server:

```bash
# On RH8 server (offline)
cd production-packages
chmod +x install.sh
./install.sh
```

### Scenario 2: Download with Self-Signed SSL Certificates

Your corporate network uses self-signed SSL certificates that cause npm to fail.

```bash
# Use --no-strict-ssl flag to bypass SSL verification
./bin/npm-cross-platform.sh --no-strict-ssl --platform linux express axios
```

### Scenario 3: Download Packages with Native Modules

Some NPM packages include native bindings that need to be compiled for the target platform.

```bash
# The tool automatically downloads correct prebuilt binaries
./bin/npm-cross-platform.sh \
  --platform linux \
  --bundle native-modules \
  sharp bcrypt sqlite3 canvas
```

## Repository Structure

```
on-prem-kits/
├── README.md                    # This file
├── npm-helper/                  # NPM cross-platform helper
│   ├── README.md               # NPM helper documentation
│   ├── package.json            # NPM helper package config
│   ├── lib/                    # Core library
│   │   └── npm-cross-platform.js
│   ├── bin/                    # Executable scripts
│   │   ├── npm-cross-platform.sh    (Linux/Mac)
│   │   └── npm-cross-platform.ps1   (Windows)
│   ├── config/                 # Configuration files
│   │   └── default-config.json
│   └── downloads/              # Downloaded packages (gitignored)
└── (future tools...)           # Additional tools coming soon
```

## Requirements

- **For NPM Helper:**
  - Node.js v14 or higher
  - npm (comes with Node.js)
  - Internet access on client machine

## Future Tools (Planned)

- Python pip package downloader
- Docker image downloader
- OS package manager helpers (yum, apt)
- Generic binary downloader
- SSL certificate manager

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

## License

MIT

## Support

For issues, questions, or feature requests, please open an issue on GitHub.

## Security Considerations

When using `--no-strict-ssl`:
- Only use in trusted networks
- Understand the security implications
- Consider using a corporate CA certificate instead when possible
- This option is provided for convenience in controlled environments

## Best Practices

1. **Test on target platform:** Always verify downloaded packages work on the actual target system
2. **Use bundles:** Create bundles for multiple packages instead of downloading individually
3. **Version pinning:** Specify exact versions for reproducible deployments
4. **Document dependencies:** Keep track of what you download and why
5. **Verify checksums:** Validate package integrity when possible
6. **Keep backups:** Maintain copies of working package bundles