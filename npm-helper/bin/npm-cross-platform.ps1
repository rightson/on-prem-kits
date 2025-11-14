#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Cross-Platform NPM Package Downloader for Windows

.DESCRIPTION
    Downloads NPM packages for a target platform (e.g., RH8/Linux) while running on Windows.
    Handles self-signed SSL certificates and platform-specific binaries.

.PARAMETER Packages
    Array of package names to download

.PARAMETER Platform
    Target platform (default: linux)

.PARAMETER Arch
    Target architecture (default: x64)

.PARAMETER Libc
    Target libc (default: glibc)

.PARAMETER Registry
    NPM registry URL (default: https://registry.npmjs.org)

.PARAMETER DownloadDir
    Download directory (default: ./downloads)

.PARAMETER NoStrictSSL
    Disable SSL certificate validation (for self-signed certificates)

.PARAMETER Global
    Install packages globally to custom prefix

.PARAMETER Bundle
    Create offline installation bundle with specified name

.PARAMETER List
    List downloaded packages

.PARAMETER Verbose
    Enable verbose output

.EXAMPLE
    .\npm-cross-platform.ps1 -Packages @("express", "lodash") -Platform linux -Arch x64

.EXAMPLE
    .\npm-cross-platform.ps1 -Packages @("typescript") -NoStrictSSL -Platform linux

.EXAMPLE
    .\npm-cross-platform.ps1 -Packages @("express", "typescript") -Bundle "my-bundle" -Platform linux

.EXAMPLE
    .\npm-cross-platform.ps1 -List
#>

[CmdletBinding()]
param(
    [Parameter(ValueFromRemainingArguments=$true)]
    [string[]]$Packages = @(),

    [string]$Platform = "linux",

    [string]$Arch = "x64",

    [string]$Libc = "glibc",

    [string]$Registry = "https://registry.npmjs.org",

    [string]$DownloadDir = (Join-Path $PSScriptRoot ".." "downloads"),

    [switch]$NoStrictSSL,

    [switch]$Global,

    [string]$Bundle,

    [switch]$List,

    [switch]$Verbose
)

$ErrorActionPreference = "Stop"

# Get the script directory
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$LibDir = Join-Path (Split-Path -Parent $ScriptDir) "lib"
$MainScript = Join-Path $LibDir "npm-cross-platform.js"

# Check if Node.js is installed
try {
    $null = Get-Command node -ErrorAction Stop
} catch {
    Write-Error "Node.js is not installed or not in PATH. Please install Node.js first."
    exit 1
}

# Check if main script exists
if (-not (Test-Path $MainScript)) {
    Write-Error "Main script not found at: $MainScript"
    exit 1
}

# Build command arguments
$Arguments = @()

if ($Platform) {
    $Arguments += "--platform", $Platform
}

if ($Arch) {
    $Arguments += "--arch", $Arch
}

if ($Libc) {
    $Arguments += "--libc", $Libc
}

if ($Registry) {
    $Arguments += "--registry", $Registry
}

if ($DownloadDir) {
    $Arguments += "--download-dir", $DownloadDir
}

if ($NoStrictSSL) {
    $Arguments += "--no-strict-ssl"
}

if ($Global) {
    $Arguments += "--global"
}

if ($Bundle) {
    $Arguments += "--bundle", $Bundle
}

if ($List) {
    $Arguments += "--list"
}

if ($Verbose) {
    $Arguments += "--verbose"
}

# Add packages
$Arguments += $Packages

# Display configuration
if ($Verbose -or (-not $List)) {
    Write-Host ""
    Write-Host "Cross-Platform NPM Package Downloader" -ForegroundColor Cyan
    Write-Host "=" * 50 -ForegroundColor Cyan
    Write-Host "Target Platform: $Platform-$Arch" -ForegroundColor Yellow
    Write-Host "Download Directory: $DownloadDir" -ForegroundColor Yellow
    Write-Host "Registry: $Registry" -ForegroundColor Yellow
    Write-Host "Strict SSL: $(-not $NoStrictSSL)" -ForegroundColor Yellow
    if ($Packages.Count -gt 0) {
        Write-Host "Packages: $($Packages -join ', ')" -ForegroundColor Yellow
    }
    Write-Host "=" * 50 -ForegroundColor Cyan
    Write-Host ""
}

# Execute the Node.js script
try {
    & node $MainScript @Arguments

    if ($LASTEXITCODE -ne 0) {
        Write-Error "Command failed with exit code: $LASTEXITCODE"
        exit $LASTEXITCODE
    }
} catch {
    Write-Error "Error executing npm-cross-platform: $_"
    exit 1
}

# Display completion message
if (-not $List -and $Packages.Count -gt 0) {
    Write-Host ""
    Write-Host "Download complete!" -ForegroundColor Green

    if ($Bundle) {
        $BundlePath = Join-Path $DownloadDir $Bundle
        Write-Host "Bundle created at: $BundlePath" -ForegroundColor Green
        Write-Host ""
        Write-Host "To install on target RH8 system:" -ForegroundColor Cyan
        Write-Host "  1. Copy the bundle directory to the target system" -ForegroundColor White
        Write-Host "  2. Run: cd $Bundle && chmod +x install.sh && ./install.sh" -ForegroundColor White
    } else {
        Write-Host "Packages downloaded to: $DownloadDir" -ForegroundColor Green
        Write-Host ""
        Write-Host "To install on target system:" -ForegroundColor Cyan
        Write-Host "  npm install -g <package-file>.tgz" -ForegroundColor White
    }
    Write-Host ""
}
