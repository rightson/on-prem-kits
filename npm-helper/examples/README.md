# NPM Cross-Platform Helper - Examples

This directory contains example scripts demonstrating common use cases for the NPM cross-platform helper.

## Examples

### 1. download-common-packages

Downloads a typical development environment including TypeScript, webpack, ESLint, etc.

**Linux/Mac:**
```bash
./download-common-packages.sh
```

**Windows:**
```powershell
.\download-common-packages.ps1
```

**Packages included:**
- typescript
- webpack & webpack-cli
- eslint & prettier
- jest
- express, axios, lodash, moment

### 2. download-native-modules

Downloads packages with native bindings and their prebuilt binaries.

**Linux/Mac:**
```bash
./download-native-modules.sh
```

**Packages included:**
- sharp (image processing)
- bcrypt (password hashing)
- sqlite3 (database)

## Customization

You can modify these scripts to download different packages or target different platforms. Just edit the package list and platform settings.

### Example Modifications

**Change target platform to Windows:**
```bash
--platform win32 \
--arch x64 \
```

**Add more packages:**
```bash
express \
axios \
your-package-here \
another-package \
```

**Pin specific versions:**
```bash
express@4.18.2 \
typescript@5.0.0 \
```

## Tips

1. Always test the bundle on the actual target system
2. Use `--verbose` to see detailed download progress
3. Check the `downloads/` directory for results
4. Bundle names must be unique or they'll overwrite existing bundles
