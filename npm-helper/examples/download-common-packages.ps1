#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Example: Download common development packages for RH8
.DESCRIPTION
    This script demonstrates downloading a typical development environment
    for offline installation on RH8 Linux systems.
#>

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$HelperDir = Join-Path (Split-Path -Parent $ScriptDir) "bin"
$HelperScript = Join-Path $HelperDir "npm-cross-platform.ps1"

Write-Host ""
Write-Host "Downloading common development packages for RH8..." -ForegroundColor Cyan
Write-Host ""

& $HelperScript `
  -Platform linux `
  -Arch x64 `
  -NoStrictSSL `
  -Bundle rh8-dev-environment `
  -Verbose `
  -Packages @(
    "typescript@latest",
    "webpack@latest",
    "webpack-cli@latest",
    "eslint@latest",
    "prettier@latest",
    "jest@latest",
    "express@latest",
    "axios@latest",
    "lodash@latest",
    "moment@latest"
  )

Write-Host ""
Write-Host "✓ Download complete!" -ForegroundColor Green
Write-Host "Bundle created at: downloads/rh8-dev-environment" -ForegroundColor Green
Write-Host ""
Write-Host "To install on RH8:" -ForegroundColor Cyan
Write-Host "  1. Copy downloads/rh8-dev-environment to your RH8 system" -ForegroundColor White
Write-Host "  2. Run: cd rh8-dev-environment && chmod +x install.sh && ./install.sh" -ForegroundColor White
Write-Host ""
