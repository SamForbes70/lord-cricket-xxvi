# Stage 11B: fetches the pinned WebView2 SDK (tools/windows/webview2-sdk.json) from nuget.org, refuses it unless its
# SHA-512 matches the pin, and lays out the files LordPenwrightKCCricket2027.exe needs beside it:
#   <Destination>\Microsoft.Web.WebView2.Core.dll, Microsoft.Web.WebView2.WinForms.dll
#   <Destination>\webview2\{x64,x86,arm64}\WebView2Loader.dll, webview2\LICENSE.txt, webview2\NOTICE.txt
# Nothing else from the package is extracted. Used by the Windows CI core leg before tools/windows/build-exe.ps1.
param(
  [Parameter(Mandatory = $true)][string]$Destination,
  # A package already downloaded (for example from a cache); it is checked against the pin like a download.
  [string]$Package = ""
)

$ErrorActionPreference = 'Stop'
$pin = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'webview2-sdk.json') | ConvertFrom-Json
if ($pin.version -ne 'LC_WEBVIEW2_SDK_PIN_V1') { throw "Unknown pin version $($pin.version)" }

if ([string]::IsNullOrWhiteSpace($Package)) {
  $Package = Join-Path ([System.IO.Path]::GetTempPath()) ("webview2-sdk-" + $pin.packageVersion + ".nupkg")
  Write-Host "Downloading $($pin.url)"
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri $pin.url -OutFile $Package -UseBasicParsing
}

$hash = (Get-FileHash -LiteralPath $Package -Algorithm SHA512).Hash.ToLowerInvariant()
if ($hash -ne $pin.sha512.ToLowerInvariant()) {
  throw "WebView2 SDK package hash mismatch: expected $($pin.sha512), got $hash. Refusing to use it."
}
$size = (Get-Item -LiteralPath $Package).Length
if ($size -ne [int64]$pin.sizeBytes) { throw "WebView2 SDK package size mismatch: expected $($pin.sizeBytes), got $size." }
Write-Host "WebView2 SDK $($pin.package) $($pin.packageVersion): SHA-512 matches the pin."

Add-Type -AssemblyName System.IO.Compression.FileSystem
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$zip = [System.IO.Compression.ZipFile]::OpenRead($Package)
try {
  foreach ($property in $pin.files.PSObject.Properties) {
    $entry = $zip.GetEntry($property.Name)
    if (-not $entry) { throw "The package has no $($property.Name)." }
    $target = Join-Path $Destination ($property.Value -replace '/', '\')
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $target, $true)
    Write-Host "  $($property.Value)"
  }
} finally {
  $zip.Dispose()
}
Write-Host "WebView2 SDK files written to $Destination"
