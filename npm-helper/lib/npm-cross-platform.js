#!/usr/bin/env node

/**
 * Cross-Platform NPM Package Downloader
 *
 * Downloads npm packages for a target platform while running on a different platform.
 * Handles native modules and platform-specific binaries.
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const tar = require('tar');
const zlib = require('zlib');

class NpmCrossPlatformHelper {
  constructor(options = {}) {
    this.targetPlatform = options.targetPlatform || 'linux';
    this.targetArch = options.targetArch || 'x64';
    this.targetLibc = options.targetLibc || 'glibc';
    this.nodeVersion = options.nodeVersion || process.version;
    this.downloadDir = options.downloadDir || path.join(process.cwd(), 'downloads');
    this.strictSSL = options.strictSSL !== undefined ? options.strictSSL : true;
    this.registry = options.registry || 'https://registry.npmjs.org';
    this.verbose = options.verbose || false;

    // Create download directory if it doesn't exist
    if (!fs.existsSync(this.downloadDir)) {
      fs.mkdirSync(this.downloadDir, { recursive: true });
    }
  }

  log(message, level = 'info') {
    if (this.verbose || level === 'error') {
      const prefix = level === 'error' ? '[ERROR]' : '[INFO]';
      console.log(`${prefix} ${message}`);
    }
  }

  /**
   * Get npm environment variables for cross-platform installation
   */
  getCrossPlatformEnv() {
    const env = { ...process.env };

    // Set target platform variables
    env.npm_config_platform = this.targetPlatform;
    env.npm_config_arch = this.targetArch;
    env.npm_config_target_platform = this.targetPlatform;
    env.npm_config_target_arch = this.targetArch;
    env.npm_config_target_libc = this.targetLibc;

    // SSL configuration
    if (!this.strictSSL) {
      env.npm_config_strict_ssl = 'false';
      env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    }

    // Registry configuration
    env.npm_config_registry = this.registry;

    return env;
  }

  /**
   * Download a package using npm pack
   */
  async downloadPackage(packageName, version = 'latest') {
    this.log(`Downloading ${packageName}@${version} for ${this.targetPlatform}-${this.targetArch}`);

    const packageSpec = version === 'latest' ? packageName : `${packageName}@${version}`;
    const env = this.getCrossPlatformEnv();

    try {
      // Use npm pack to download the package
      const command = `npm pack ${packageSpec} --pack-destination="${this.downloadDir}"`;

      this.log(`Executing: ${command}`);

      const output = execSync(command, {
        env,
        cwd: this.downloadDir,
        encoding: 'utf8',
        stdio: this.verbose ? 'inherit' : 'pipe'
      });

      this.log(`Successfully downloaded ${packageSpec}`);
      return output.trim();
    } catch (error) {
      this.log(`Error downloading ${packageSpec}: ${error.message}`, 'error');
      throw error;
    }
  }

  /**
   * Install packages globally with cross-platform support
   */
  async installGlobal(packages, options = {}) {
    this.log(`Installing global packages for ${this.targetPlatform}-${this.targetArch}`);

    if (!Array.isArray(packages)) {
      packages = [packages];
    }

    const env = this.getCrossPlatformEnv();
    const installDir = options.installDir || path.join(this.downloadDir, 'global-packages');

    // Create install directory
    if (!fs.existsSync(installDir)) {
      fs.mkdirSync(installDir, { recursive: true });
    }

    // Set npm prefix to custom location
    env.npm_config_prefix = installDir;

    for (const pkg of packages) {
      try {
        this.log(`Installing ${pkg} globally`);

        const command = `npm install -g ${pkg}`;

        execSync(command, {
          env,
          cwd: installDir,
          encoding: 'utf8',
          stdio: this.verbose ? 'inherit' : 'pipe'
        });

        this.log(`Successfully installed ${pkg}`);
      } catch (error) {
        this.log(`Error installing ${pkg}: ${error.message}`, 'error');
        if (!options.continueOnError) {
          throw error;
        }
      }
    }

    return installDir;
  }

  /**
   * Download package metadata from npm registry
   */
  async getPackageMetadata(packageName) {
    return new Promise((resolve, reject) => {
      const url = `${this.registry}/${packageName}`;
      this.log(`Fetching metadata for ${packageName} from ${url}`);

      const urlObj = new URL(url);
      const protocol = urlObj.protocol === 'https:' ? https : http;

      const options = {
        rejectUnauthorized: this.strictSSL
      };

      protocol.get(url, options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve(json);
          } catch (error) {
            reject(new Error(`Failed to parse metadata for ${packageName}: ${error.message}`));
          }
        });
      }).on('error', (error) => {
        reject(new Error(`Failed to fetch metadata for ${packageName}: ${error.message}`));
      });
    });
  }

  /**
   * Download a file from URL
   */
  downloadFile(url, destPath) {
    return new Promise((resolve, reject) => {
      this.log(`Downloading ${url} to ${destPath}`);

      const file = fs.createWriteStream(destPath);
      const urlObj = new URL(url);
      const protocol = urlObj.protocol === 'https:' ? https : http;

      const options = {
        rejectUnauthorized: this.strictSSL,
        headers: {
          'User-Agent': 'npm-cross-platform-helper'
        }
      };

      const request = protocol.get(url, options, (response) => {
        // Handle redirects
        if (response.statusCode === 301 || response.statusCode === 302) {
          this.log(`Following redirect to ${response.headers.location}`);
          return this.downloadFile(response.headers.location, destPath)
            .then(resolve)
            .catch(reject);
        }

        if (response.statusCode !== 200) {
          reject(new Error(`Failed to download ${url}: HTTP ${response.statusCode}`));
          return;
        }

        response.pipe(file);

        file.on('finish', () => {
          file.close();
          this.log(`Downloaded successfully: ${destPath}`);
          resolve(destPath);
        });
      });

      request.on('error', (error) => {
        fs.unlink(destPath, () => {});
        reject(new Error(`Failed to download ${url}: ${error.message}`));
      });

      file.on('error', (error) => {
        fs.unlink(destPath, () => {});
        reject(new Error(`Failed to write ${destPath}: ${error.message}`));
      });
    });
  }

  /**
   * Extract package.json from a tarball
   */
  async extractPackageJson(tarballPath) {
    return new Promise((resolve, reject) => {
      this.log(`Extracting package.json from ${tarballPath}`);

      let packageJson = null;

      const extract = tar.t({
        onentry: (entry) => {
          if (entry.path.endsWith('package.json') && !packageJson) {
            const chunks = [];
            entry.on('data', (chunk) => chunks.push(chunk));
            entry.on('end', () => {
              try {
                const content = Buffer.concat(chunks).toString('utf8');
                packageJson = JSON.parse(content);
              } catch (error) {
                this.log(`Failed to parse package.json: ${error.message}`, 'error');
              }
            });
          }
        }
      });

      const readStream = fs.createReadStream(tarballPath);
      const gunzip = zlib.createGunzip();

      readStream
        .pipe(gunzip)
        .pipe(extract)
        .on('finish', () => {
          if (packageJson) {
            resolve(packageJson);
          } else {
            reject(new Error('package.json not found in tarball'));
          }
        })
        .on('error', reject);
    });
  }

  /**
   * Check if package uses prebuild-install
   */
  usesPrebuildInstall(packageJson) {
    if (!packageJson) return false;

    const deps = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
      ...packageJson.optionalDependencies
    };

    return !!(deps['prebuild-install'] || deps['prebuildify'] || packageJson.binary);
  }

  /**
   * Get prebuild download URL
   */
  getPrebuildUrl(packageJson) {
    // Check for binary configuration (used by prebuild-install)
    if (packageJson.binary) {
      const { host, remote_path, package_name, module_name } = packageJson.binary;

      if (host && remote_path && (package_name || module_name)) {
        // Build the URL with platform-specific tags
        let url = host + remote_path;

        // Replace template variables
        const replacements = {
          '{name}': packageJson.name,
          '{version}': packageJson.version,
          '{platform}': this.targetPlatform,
          '{arch}': this.targetArch,
          '{libc}': this.targetLibc,
          '{node_abi}': this.getNodeAbi(),
          '{module_name}': module_name || package_name,
          '{package_name}': package_name || module_name
        };

        for (const [key, value] of Object.entries(replacements)) {
          url = url.replace(new RegExp(key, 'g'), value);
        }

        // Add filename
        const fileName = (package_name || module_name)
          .replace('{platform}', this.targetPlatform)
          .replace('{arch}', this.targetArch)
          .replace('{libc}', this.targetLibc)
          .replace('{node_abi}', this.getNodeAbi());

        if (!url.endsWith('/')) url += '/';
        url += fileName;

        return url;
      }
    }

    // Fallback to GitHub releases pattern
    if (packageJson.repository && packageJson.repository.url) {
      const repoUrl = packageJson.repository.url
        .replace('git+', '')
        .replace('.git', '')
        .replace('git://', 'https://');

      const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (match) {
        const [, owner, repo] = match;
        const abi = this.getNodeAbi();
        const platform = this.targetPlatform;
        const arch = this.targetArch;

        // Common prebuild naming patterns
        const patterns = [
          `${platform}-${arch}-${abi}.tar.gz`,
          `${packageJson.name}-v${packageJson.version}-node-v${abi}-${platform}-${arch}.tar.gz`,
          `${platform}-${arch}.tar.gz`
        ];

        return {
          baseUrl: `https://github.com/${owner}/${repo}/releases/download/v${packageJson.version}`,
          patterns
        };
      }
    }

    return null;
  }

  /**
   * Get Node.js ABI version
   */
  getNodeAbi() {
    const version = this.nodeVersion;
    const match = version.match(/^v?(\d+)\./);
    if (match) {
      const major = parseInt(match[1]);
      // Node ABI mapping (simplified)
      const abiMap = {
        20: '115',
        18: '108',
        16: '93',
        14: '83',
        12: '72',
        10: '64'
      };
      return abiMap[major] || '108'; // Default to Node 18 ABI
    }
    return '108';
  }

  /**
   * Download and extract prebuilt binaries
   */
  async downloadPrebuild(packageJson, tarballPath) {
    if (!this.usesPrebuildInstall(packageJson)) {
      this.log(`Package ${packageJson.name} does not use prebuild-install`);
      return null;
    }

    this.log(`Package ${packageJson.name} uses prebuild-install, downloading prebuilt binary`);

    const prebuildUrl = this.getPrebuildUrl(packageJson);
    if (!prebuildUrl) {
      this.log(`Could not determine prebuild URL for ${packageJson.name}`, 'error');
      return null;
    }

    const prebuildDir = path.join(this.downloadDir, 'prebuilds', packageJson.name);
    if (!fs.existsSync(prebuildDir)) {
      fs.mkdirSync(prebuildDir, { recursive: true });
    }

    try {
      let downloadedFile = null;

      if (typeof prebuildUrl === 'string') {
        // Single URL
        const fileName = path.basename(prebuildUrl);
        const destPath = path.join(prebuildDir, fileName);
        await this.downloadFile(prebuildUrl, destPath);
        downloadedFile = destPath;
      } else if (prebuildUrl.baseUrl && prebuildUrl.patterns) {
        // Try multiple patterns
        for (const pattern of prebuildUrl.patterns) {
          const url = `${prebuildUrl.baseUrl}/${pattern}`;
          const destPath = path.join(prebuildDir, pattern);

          try {
            await this.downloadFile(url, destPath);
            downloadedFile = destPath;
            break;
          } catch (error) {
            this.log(`Failed to download ${url}: ${error.message}`);
          }
        }
      }

      if (downloadedFile) {
        // Extract prebuild to package
        this.log(`Extracting prebuild binary to package`);
        const extractDir = path.join(prebuildDir, 'extracted');
        if (!fs.existsSync(extractDir)) {
          fs.mkdirSync(extractDir, { recursive: true });
        }

        await tar.x({
          file: downloadedFile,
          cwd: extractDir
        });

        this.log(`Prebuild binary downloaded and extracted successfully`);
        return extractDir;
      } else {
        this.log(`Could not download prebuild binary for ${packageJson.name}`, 'error');
        return null;
      }
    } catch (error) {
      this.log(`Error downloading prebuild: ${error.message}`, 'error');
      return null;
    }
  }

  /**
   * Copy files recursively
   */
  copyRecursive(src, dest) {
    if (!fs.existsSync(src)) {
      return;
    }

    const stats = fs.statSync(src);

    if (stats.isDirectory()) {
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest, { recursive: true });
      }

      const files = fs.readdirSync(src);
      for (const file of files) {
        this.copyRecursive(path.join(src, file), path.join(dest, file));
      }
    } else {
      fs.copyFileSync(src, dest);
    }
  }

  /**
   * Process package with prebuild support
   */
  async processPackageWithPrebuilds(packageName, version = 'latest') {
    // Download package tarball
    const tarballName = await this.downloadPackage(packageName, version);
    const tarballPath = path.join(this.downloadDir, tarballName);

    // Extract and analyze package.json
    try {
      const packageJson = await this.extractPackageJson(tarballPath);

      // Download prebuilt binaries if needed
      const prebuildPath = await this.downloadPrebuild(packageJson, tarballPath);

      return {
        tarball: tarballName,
        tarballPath,
        packageJson,
        prebuildPath,
        hasPrebuild: !!prebuildPath
      };
    } catch (error) {
      this.log(`Error processing package ${packageName}: ${error.message}`, 'error');
      return {
        tarball: tarballName,
        tarballPath,
        error: error.message
      };
    }
  }

  /**
   * Create a package bundle for offline installation
   */
  async createOfflineBundle(packages, bundleName = 'npm-bundle') {
    this.log(`Creating offline bundle: ${bundleName}`);

    const bundleDir = path.join(this.downloadDir, bundleName);
    const packagesDir = path.join(bundleDir, 'packages');

    // Create bundle directories
    if (!fs.existsSync(packagesDir)) {
      fs.mkdirSync(packagesDir, { recursive: true });
    }

    // Download all packages with prebuild support
    const downloadedPackages = [];
    const prebuildsDir = path.join(bundleDir, 'prebuilds');

    for (const pkg of packages) {
      try {
        const result = await this.processPackageWithPrebuilds(pkg);
        downloadedPackages.push({
          name: pkg,
          tarball: result.tarball,
          hasPrebuild: result.hasPrebuild,
          prebuildPath: result.prebuildPath
        });

        // Move tarball to bundle directory
        const srcPath = path.join(this.downloadDir, result.tarball);
        const destPath = path.join(packagesDir, result.tarball);
        if (fs.existsSync(srcPath)) {
          fs.renameSync(srcPath, destPath);
        }

        // Copy prebuilds if they exist
        if (result.hasPrebuild && result.prebuildPath) {
          const prebuildDestDir = path.join(prebuildsDir, pkg);
          if (!fs.existsSync(prebuildDestDir)) {
            fs.mkdirSync(prebuildDestDir, { recursive: true });
          }

          // Copy prebuild files
          this.copyRecursive(result.prebuildPath, prebuildDestDir);
          this.log(`Copied prebuilds for ${pkg} to bundle`);
        }
      } catch (error) {
        this.log(`Failed to download ${pkg}: ${error.message}`, 'error');
      }
    }

    // Create installation script for target platform
    const installScript = this.generateInstallScript(downloadedPackages);
    fs.writeFileSync(path.join(bundleDir, 'install.sh'), installScript, { mode: 0o755 });

    // Create Windows installation script
    const installScriptWin = this.generateInstallScriptWindows(downloadedPackages);
    fs.writeFileSync(path.join(bundleDir, 'install.ps1'), installScriptWin);

    // Create metadata file
    const metadata = {
      created: new Date().toISOString(),
      targetPlatform: this.targetPlatform,
      targetArch: this.targetArch,
      targetLibc: this.targetLibc,
      nodeVersion: this.nodeVersion,
      packages: downloadedPackages
    };
    fs.writeFileSync(
      path.join(bundleDir, 'bundle-metadata.json'),
      JSON.stringify(metadata, null, 2)
    );

    this.log(`Bundle created successfully at: ${bundleDir}`);
    return bundleDir;
  }

  /**
   * Generate installation script for Linux/Mac
   */
  generateInstallScript(packages) {
    return `#!/bin/bash
# Offline NPM Package Installation Script
# Generated: ${new Date().toISOString()}
# Target Platform: ${this.targetPlatform}-${this.targetArch}

set -e

SCRIPT_DIR="$( cd "$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
PACKAGES_DIR="$SCRIPT_DIR/packages"

echo "Installing packages for ${this.targetPlatform}-${this.targetArch}..."

# Install each package globally
${packages.map(pkg => `npm install -g "$PACKAGES_DIR/${pkg.tarball}"`).join('\n')}

echo "Installation complete!"
`;
  }

  /**
   * Generate installation script for Windows
   */
  generateInstallScriptWindows(packages) {
    return `# Offline NPM Package Installation Script (Windows)
# Generated: ${new Date().toISOString()}
# Target Platform: ${this.targetPlatform}-${this.targetArch}

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackagesDir = Join-Path $ScriptDir "packages"

Write-Host "Installing packages for ${this.targetPlatform}-${this.targetArch}..."

# Install each package globally
${packages.map(pkg => `npm install -g (Join-Path $PackagesDir "${pkg.tarball}")`).join('\n')}

Write-Host "Installation complete!"
`;
  }

  /**
   * List available packages in download directory
   */
  listDownloaded() {
    const files = fs.readdirSync(this.downloadDir);
    const packages = files.filter(f => f.endsWith('.tgz'));

    console.log('\nDownloaded packages:');
    console.log('='.repeat(50));
    packages.forEach(pkg => {
      const stats = fs.statSync(path.join(this.downloadDir, pkg));
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
      console.log(`  ${pkg} (${sizeMB} MB)`);
    });
    console.log('='.repeat(50));
    console.log(`Total: ${packages.length} packages\n`);
  }
}

module.exports = NpmCrossPlatformHelper;

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`
Cross-Platform NPM Package Downloader

Usage: node npm-cross-platform.js [options] <packages...>

Options:
  --platform <platform>     Target platform (default: linux)
  --arch <arch>             Target architecture (default: x64)
  --libc <libc>             Target libc (default: glibc)
  --node <version>          Target Node.js version (default: current)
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
  node npm-cross-platform.js --platform linux --arch x64 express lodash

  # Download with self-signed certificates
  node npm-cross-platform.js --no-strict-ssl --platform linux typescript

  # Create offline bundle
  node npm-cross-platform.js --platform linux --bundle my-bundle express typescript

  # List downloaded packages
  node npm-cross-platform.js --list
`);
    process.exit(0);
  }

  // Parse arguments
  const options = {
    targetPlatform: 'linux',
    targetArch: 'x64',
    targetLibc: 'glibc',
    nodeVersion: process.version,
    registry: 'https://registry.npmjs.org',
    downloadDir: path.join(process.cwd(), 'downloads'),
    strictSSL: true,
    verbose: false,
    isGlobal: false,
    bundleName: null,
    listOnly: false
  };

  const packages = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--platform':
        options.targetPlatform = args[++i];
        break;
      case '--arch':
        options.targetArch = args[++i];
        break;
      case '--libc':
        options.targetLibc = args[++i];
        break;
      case '--node':
        options.nodeVersion = args[++i];
        break;
      case '--registry':
        options.registry = args[++i];
        break;
      case '--download-dir':
        options.downloadDir = args[++i];
        break;
      case '--no-strict-ssl':
        options.strictSSL = false;
        break;
      case '--global':
        options.isGlobal = true;
        break;
      case '--bundle':
        options.bundleName = args[++i];
        break;
      case '--list':
        options.listOnly = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      default:
        if (!arg.startsWith('--')) {
          packages.push(arg);
        }
    }
  }

  const helper = new NpmCrossPlatformHelper(options);

  // Execute commands
  (async () => {
    try {
      if (options.listOnly) {
        helper.listDownloaded();
      } else if (options.bundleName) {
        await helper.createOfflineBundle(packages, options.bundleName);
      } else if (options.isGlobal) {
        await helper.installGlobal(packages);
      } else {
        for (const pkg of packages) {
          await helper.downloadPackage(pkg);
        }
        helper.listDownloaded();
      }
    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  })();
}
