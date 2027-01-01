param(
  [switch]$StartMenu
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$ExePath = Join-Path $RepoRoot 'LordPenwrightKCCricket2027.exe'
$BatPath = Join-Path $RepoRoot 'Play-Lord-Penwright-KC-Cricket.bat'
$Target = if (Test-Path $ExePath) { $ExePath } else { $BatPath }

if (-not (Test-Path $Target)) {
  throw "Launcher target not found at $Target"
}

$Shell = New-Object -ComObject WScript.Shell
$DesktopDir = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopDir 'Lord Penwright KC Cricket 2027.lnk'
$Shortcut = $Shell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $Target
$Shortcut.WorkingDirectory = $RepoRoot
$Shortcut.Description = 'Launch Lord Penwright KC Cricket 2027 (local offline management career)'
if (-not $Target.EndsWith('.exe')) { $Shortcut.WindowStyle = 7 }
$Shortcut.Save()
Write-Host "Created Desktop shortcut: $ShortcutPath"
# The shortcuts this script made under the game's earlier names; they start a file that has gone.
$OldNames = @('Lord Cricket XXVI.lnk', 'Lord Penwright Cricket 2027.lnk')
foreach ($old in $OldNames) { Remove-Item -LiteralPath (Join-Path $DesktopDir $old) -Force -ErrorAction SilentlyContinue }

if ($StartMenu) {
  $ProgramsDir = [Environment]::GetFolderPath('Programs')
  $MenuPath = Join-Path $ProgramsDir 'Lord Penwright KC Cricket 2027.lnk'
  $MenuShortcut = $Shell.CreateShortcut($MenuPath)
  $MenuShortcut.TargetPath = $Target
  $MenuShortcut.WorkingDirectory = $RepoRoot
  $MenuShortcut.Description = 'Launch Lord Penwright KC Cricket 2027 (local offline management career)'
  if (-not $Target.EndsWith('.exe')) { $MenuShortcut.WindowStyle = 7 }
  $MenuShortcut.Save()
  Write-Host "Created Start Menu shortcut: $MenuPath"
  foreach ($old in $OldNames) { Remove-Item -LiteralPath (Join-Path $ProgramsDir $old) -Force -ErrorAction SilentlyContinue }
}
