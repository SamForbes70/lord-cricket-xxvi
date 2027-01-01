param(
  [string]$OutFile = "",
  # Optional .ico to embed as the EXE's icon (scripts/make-icon.mjs draws the game's icon).
  [string]$Icon = "",
  # Stage 11B: a folder laid out by fetch-webview2-sdk.ps1. With it the EXE opens the game in its own WebView2 window
  # and the SDK files are copied beside it; without it the EXE is built as before and opens Edge or Chrome.
  [string]$WebView2Sdk = ""
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$SourceCs = Join-Path $PSScriptRoot 'LordPenwrightKCCricketLauncher.cs'
if (-not (Test-Path $SourceCs)) {
  throw "Launcher source not found: $SourceCs"
}

if ([string]::IsNullOrWhiteSpace($OutFile)) {
  $OutFile = Join-Path $RepoRoot 'LordPenwrightKCCricket2027.exe'
}

$CscCandidates = @(
  (Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'),
  (Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe')
)
$Csc = $CscCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Csc) {
  throw 'Windows .NET Framework 4.x csc.exe was not found under %WINDIR%\Microsoft.NET.'
}

$OutDir = Split-Path -Parent $OutFile
if ($OutDir -and -not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
}

$sdkFiles = @(
  'Microsoft.Web.WebView2.Core.dll',
  'Microsoft.Web.WebView2.WinForms.dll',
  'webview2\x64\WebView2Loader.dll',
  'webview2\x86\WebView2Loader.dll',
  'webview2\arm64\WebView2Loader.dll',
  'webview2\LICENSE.txt',
  'webview2\NOTICE.txt'
)

Write-Host "Compiling $OutFile using $Csc..."
$cscArgs = @('/nologo', '/optimize+', '/target:winexe', "/out:$OutFile")
if (-not [string]::IsNullOrWhiteSpace($Icon)) {
  if (-not (Test-Path -LiteralPath $Icon)) { throw "Icon not found: $Icon" }
  $cscArgs += "/win32icon:$((Resolve-Path -LiteralPath $Icon).Path)"
}
if (-not [string]::IsNullOrWhiteSpace($WebView2Sdk)) {
  $sdk = (Resolve-Path -LiteralPath $WebView2Sdk).Path
  foreach ($f in $sdkFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $sdk $f))) { throw "WebView2 SDK file missing: $(Join-Path $sdk $f). Run fetch-webview2-sdk.ps1 first." }
  }
  $cscArgs += @('/define:WEBVIEW2', "/r:$(Join-Path $sdk 'Microsoft.Web.WebView2.Core.dll')", "/r:$(Join-Path $sdk 'Microsoft.Web.WebView2.WinForms.dll')")
}
$cscArgs += @('/r:System.Windows.Forms.dll', '/r:System.Drawing.dll', $SourceCs)
& $Csc @cscArgs
if ($LASTEXITCODE -ne 0) {
  throw 'csc.exe failed to compile LordPenwrightKCCricket2027.exe'
}

if (-not [string]::IsNullOrWhiteSpace($WebView2Sdk)) {
  $exeDir = (Resolve-Path -LiteralPath (Split-Path -Parent (Resolve-Path -LiteralPath $OutFile).Path)).Path
  if ($exeDir.TrimEnd('\') -ne $sdk.TrimEnd('\')) {
    foreach ($f in $sdkFiles) {
      $target = Join-Path $exeDir $f
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
      Copy-Item -LiteralPath (Join-Path $sdk $f) -Destination $target -Force
    }
  }
  Write-Host "Built $OutFile with the WebView2 window; SDK files copied beside it."
} else {
  Write-Host "Built $OutFile"
}
