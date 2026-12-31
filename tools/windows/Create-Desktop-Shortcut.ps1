param(
  [switch]$StartMenu
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$ExePath = Join-Path $RepoRoot 'LordPenwrightCricket2027.exe'
$BatPath = Join-Path $RepoRoot 'Play-Lord-Penwright-Cricket.bat'
$Target = if (Test-Path $ExePath) { $ExePath } else { $BatPath }

if (-not (Test-Path $Target)) {
  throw "Launcher target not found at $Target"
}

$Shell = New-Object -ComObject WScript.Shell
$DesktopDir = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopDir 'Lord Penwright Cricket 2027.lnk'
$Shortcut = $Shell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $Target
$Shortcut.WorkingDirectory = $RepoRoot
$Shortcut.Description = 'Launch Lord Penwright Cricket 2027 (local offline management career)'
if (-not $Target.EndsWith('.exe')) { $Shortcut.WindowStyle = 7 }
$Shortcut.Save()
Write-Host "Created Desktop shortcut: $ShortcutPath"
# The shortcut this script made before the game was renamed; it starts a file that has gone.
$OldName = 'Lord Cricket XXVI.lnk'
Remove-Item -LiteralPath (Join-Path $DesktopDir $OldName) -Force -ErrorAction SilentlyContinue

if ($StartMenu) {
  $ProgramsDir = [Environment]::GetFolderPath('Programs')
  $MenuPath = Join-Path $ProgramsDir 'Lord Penwright Cricket 2027.lnk'
  $MenuShortcut = $Shell.CreateShortcut($MenuPath)
  $MenuShortcut.TargetPath = $Target
  $MenuShortcut.WorkingDirectory = $RepoRoot
  $MenuShortcut.Description = 'Launch Lord Penwright Cricket 2027 (local offline management career)'
  if (-not $Target.EndsWith('.exe')) { $MenuShortcut.WindowStyle = 7 }
  $MenuShortcut.Save()
  Write-Host "Created Start Menu shortcut: $MenuPath"
  Remove-Item -LiteralPath (Join-Path $ProgramsDir $OldName) -Force -ErrorAction SilentlyContinue
}
