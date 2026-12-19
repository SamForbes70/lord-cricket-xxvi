# Stage 11C (Windows CI only): makes sure the Microsoft Edge WebView2 Runtime is installed, so the WebView2 window smoke
# test runs the window and not the Edge fallback. Reports the installed version; when none is found it downloads
# Microsoft's Evergreen bootstrapper, refuses it unless Windows reports a valid Authenticode signature from Microsoft,
# runs it silently and checks again. Players do not run this: on a PC without the runtime the EXE opens Edge instead.
param(
  [string]$BootstrapperUrl = 'https://go.microsoft.com/fwlink/p/?LinkId=2124703'
)

$ErrorActionPreference = 'Stop'
$clientId = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'

function Get-RuntimeVersion {
  $keys = @(
    "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$clientId",
    "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$clientId",
    "HKCU:\Software\Microsoft\EdgeUpdate\Clients\$clientId"
  )
  foreach ($key in $keys) {
    try {
      $pv = (Get-ItemProperty -LiteralPath $key -Name pv -ErrorAction Stop).pv
      if ($pv -and $pv -ne '0.0.0.0') { return [string]$pv }
    } catch {}
  }
  return $null
}

$version = Get-RuntimeVersion
if ($version) {
  Write-Host "WebView2 Runtime already installed: $version"
  exit 0
}

Write-Host 'WebView2 Runtime not found; installing the Evergreen runtime from Microsoft.'
$installer = Join-Path ([System.IO.Path]::GetTempPath()) 'MicrosoftEdgeWebview2Setup.exe'
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri $BootstrapperUrl -OutFile $installer -UseBasicParsing
$signature = Get-AuthenticodeSignature -FilePath $installer
$subject = if ($signature.SignerCertificate) { $signature.SignerCertificate.Subject } else { '' }
Write-Host "Bootstrapper signature: $($signature.Status); signer: $subject"
if ($signature.Status -ne 'Valid' -or $subject -notmatch 'O=Microsoft Corporation') {
  throw 'The WebView2 bootstrapper is not validly signed by Microsoft; refusing to run it.'
}
$process = Start-Process -FilePath $installer -ArgumentList @('/silent', '/install') -PassThru -Wait
Write-Host "Bootstrapper exit code: $($process.ExitCode)"
$version = Get-RuntimeVersion
if (-not $version) { throw 'The WebView2 Runtime is still not installed after running the bootstrapper.' }
Write-Host "WebView2 Runtime installed: $version"
