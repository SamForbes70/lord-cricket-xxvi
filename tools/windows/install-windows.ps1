# Installs Lord Penwright KC Cricket 2027 for the current Windows user (owner order of 20 November 2026, step 6: a free, unsigned
# installer). Copies the unzipped game to a per-user folder, adds Start menu and desktop shortcuts with the game's icon,
# and registers it under Settings > Apps for this user only, so no administrator rights are needed. Run it again to
# update in place. -Uninstall removes the program, its shortcuts and its Apps entry.
#
# Saves (stage 11B, owner decision 169, Q3): the game's own window keeps its saves in -SavesFolder
# (%LOCALAPPDATA%\LordCricketXXVI), outside the program folder, so installing or updating never touches them, and
# uninstalling keeps them unless the player ticks "Also delete my saves" (or passes -DeleteSaves). Saves made in a
# browser live in that browser and are never touched.
#
# The game was called Lord Cricket XXVI until December 2026. The program folder, the registry key and the saves folder
# keep that name on purpose: they are how this installer finds a copy installed under the old name, and its saves, so
# an update leaves one Apps entry and one set of shortcuts (docs/pavilion/step13/RENAME_LORD_PENWRIGHT.md).
#
# The shortcut folders, the registry key and the saves folder can be overridden so the Windows CI job can test a full
# install and uninstall without touching the runner's real desktop. -Quiet shows no dialog.
param(
  [switch]$Uninstall,
  [string]$Destination = (Join-Path $env:LOCALAPPDATA 'Programs\LordCricketXXVI'),
  [string[]]$ShortcutFolders = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')),
  [string]$RegistryKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\LordCricketXXVI',
  [string]$SavesFolder = (Join-Path $env:LOCALAPPDATA 'LordCricketXXVI'),
  [switch]$DeleteSaves,
  [switch]$Quiet
)

$ErrorActionPreference = 'Stop'
$ShortcutName = 'Lord Penwright KC Cricket 2027.lnk'
# What versions from before the rename left behind: their shortcut, and their program files in the program folder.
$OldShortcutName = 'Lord Cricket XXVI.lnk'
# The name the game had for a day before KC was added (31 December 2026 to 1 January 2027).
$InterimShortcutName = 'Lord Penwright Cricket 2027.lnk'
$OldProgramFiles = @('LordCricketXXVI.exe', 'Play-Lord-Cricket.bat', 'Stop-Lord-Cricket.bat', 'Install-Lord-Cricket.bat', 'LordCricketLauncher.cs', 'lord-cricket.ico', 'LordPenwrightCricket2027.exe', 'Play-Lord-Penwright-Cricket.bat', 'Stop-Lord-Penwright-Cricket.bat', 'Install-Lord-Penwright-Cricket.bat', 'LordPenwrightCricketLauncher.cs', 'lord-penwright-cricket.ico')

$savesFull = [System.IO.Path]::GetFullPath($SavesFolder).TrimEnd('\')
$destinationCheck = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\')
if ($savesFull -eq $destinationCheck -or $savesFull.StartsWith($destinationCheck + '\') -or $destinationCheck.StartsWith($savesFull + '\')) {
  throw "The program folder ($Destination) and the saves folder ($SavesFolder) must be separate."
}

function Say([string]$Text) {
  if (-not $Quiet) { Write-Host $Text }
}

function Stop-RunningGame([string]$Folder) {
  $starter = Join-Path $Folder 'start-windows.ps1'
  if (Test-Path -LiteralPath $starter) {
    try {
      & powershell -NoProfile -ExecutionPolicy Bypass -File $starter -Stop | Out-Null
    } catch {
      # Nothing was running.
    }
  }
  # Stage 11B: the game's own window serves on http://localhost:4181.
  try {
    Invoke-RestMethod -Uri 'http://localhost:4181/__lcxxvi-shutdown' -Method Post -Headers @{ 'X-LCXXVI-Shutdown' = '1' } -TimeoutSec 3 | Out-Null
    Start-Sleep -Seconds 2
  } catch {
    # Nothing was running.
  }
}

# Asks whether to delete the saves too. Returns $null when the player cancels.
function Confirm-Uninstall {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'Uninstall Lord Penwright KC Cricket 2027'
  $form.FormBorderStyle = 'FixedDialog'
  $form.MaximizeBox = $false
  $form.MinimizeBox = $false
  $form.StartPosition = 'CenterScreen'
  $form.AutoSize = $true
  $form.AutoSizeMode = 'GrowAndShrink'
  $layout = New-Object System.Windows.Forms.FlowLayoutPanel
  $layout.FlowDirection = 'TopDown'
  $layout.AutoSize = $true
  $layout.Padding = New-Object System.Windows.Forms.Padding(12)
  $text = New-Object System.Windows.Forms.Label
  $text.AutoSize = $true
  $text.MaximumSize = New-Object System.Drawing.Size(460, 0)
  $text.Text = "This removes the program, its shortcuts and its Apps entry.`r`n`r`nYour saves are kept unless you tick the box: the game window's saves in $SavesFolder. Saves made in a browser stay in that browser either way."
  $check = New-Object System.Windows.Forms.CheckBox
  $check.AutoSize = $true
  $check.Text = 'Also delete my saves'
  $check.Checked = $false
  $buttons = New-Object System.Windows.Forms.FlowLayoutPanel
  $buttons.AutoSize = $true
  $ok = New-Object System.Windows.Forms.Button
  $ok.Text = 'Uninstall'
  $ok.DialogResult = [System.Windows.Forms.DialogResult]::OK
  $cancel = New-Object System.Windows.Forms.Button
  $cancel.Text = 'Cancel'
  $cancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
  $buttons.Controls.AddRange(@($ok, $cancel))
  $layout.Controls.AddRange(@($text, $check, $buttons))
  $form.Controls.Add($layout)
  $form.AcceptButton = $ok
  $form.CancelButton = $cancel
  $result = $form.ShowDialog()
  $deleteSaves = $check.Checked
  $form.Dispose()
  if ($result -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
  return $deleteSaves
}

function Remove-Saves {
  if (-not (Test-Path -LiteralPath $savesFull)) { return }
  # A guard against deleting a drive, the user's folder or LOCALAPPDATA itself through a mistyped -SavesFolder.
  $parent = Split-Path -Parent $savesFull
  $refused = @([System.IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\'), [System.IO.Path]::GetFullPath($env:USERPROFILE).TrimEnd('\'))
  if (-not $parent -or $refused -contains $savesFull) {
    throw "Refusing to delete $savesFull as a saves folder."
  }
  # The window's browser processes can hold files for a few seconds after it closes.
  for ($i = 1; $i -le 15; $i++) {
    try { Remove-Item -LiteralPath $savesFull -Recurse -Force -ErrorAction Stop; return } catch { if ($i -eq 15) { throw }; Start-Sleep -Seconds 1 }
  }
}

function Remove-Shortcuts([string[]]$Names) {
  foreach ($folder in $ShortcutFolders) {
    if (-not $folder) { continue }
    foreach ($name in $Names) {
      $path = Join-Path $folder $name
      if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
  }
}

if ($Uninstall) {
  $removeSaves = [bool]$DeleteSaves
  if (-not $Quiet -and -not $DeleteSaves) {
    $answer = Confirm-Uninstall
    if ($null -eq $answer) { Say 'Uninstall cancelled; nothing was changed.'; exit 0 }
    $removeSaves = [bool]$answer
  }
  Stop-RunningGame $Destination
  Remove-Shortcuts @($ShortcutName, $OldShortcutName, $InterimShortcutName)
  if (Test-Path -LiteralPath $RegistryKey) { Remove-Item -LiteralPath $RegistryKey -Recurse -Force }
  if (Test-Path -LiteralPath $Destination) {
    # This script may be running from inside the folder; PowerShell has already read it, so the folder can go.
    Remove-Item -LiteralPath $Destination -Recurse -Force
  }
  if ($removeSaves) {
    Remove-Saves
    Say "Lord Penwright KC Cricket 2027 and the game window's saves ($SavesFolder) have been removed. Saves made in a browser stay in that browser until you clear them there."
  } else {
    Say "Lord Penwright KC Cricket 2027 has been removed. Your saves are kept: the game window's in $SavesFolder, and any made in a browser stay in that browser."
  }
  exit 0
}

$Source = $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $Source 'index.html'))) {
  throw "Run this from the unzipped game folder: index.html was not found in $Source."
}

$sourceFull = [System.IO.Path]::GetFullPath($Source).TrimEnd('\')
$destinationFull = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\')
if ($sourceFull -ne $destinationFull) {
  Stop-RunningGame $Destination
  if (Test-Path -LiteralPath $Destination) { Remove-Item -LiteralPath $Destination -Recurse -Force }
  New-Item -ItemType Directory -Path $Destination -Force | Out-Null
  Get-ChildItem -LiteralPath $Source -Force | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $Destination -Recurse -Force
  }
}
# The old folder is replaced above, so this only finds something when a new zip was extracted over an old copy.
foreach ($name in $OldProgramFiles) {
  $path = Join-Path $Destination $name
  if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
}

$exe = Join-Path $Destination 'LordPenwrightKCCricket2027.exe'
$bat = Join-Path $Destination 'Play-Lord-Penwright-KC-Cricket.bat'
$target = if (Test-Path -LiteralPath $exe) { $exe } else { $bat }
$icon = Join-Path $Destination 'lord-penwright-kc-cricket.ico'

$shell = New-Object -ComObject WScript.Shell
foreach ($folder in $ShortcutFolders) {
  if (-not $folder) { continue }
  if (-not (Test-Path -LiteralPath $folder)) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
  $link = $shell.CreateShortcut((Join-Path $folder $ShortcutName))
  $link.TargetPath = $target
  $link.WorkingDirectory = $Destination
  $link.Description = 'Lord Penwright KC Cricket 2027: offline cricket management'
  if (Test-Path -LiteralPath $icon) { $link.IconLocation = "$icon,0" }
  if (-not $target.EndsWith('.exe')) { $link.WindowStyle = 7 }
  $link.Save()
}
# Only now that the new shortcuts exist: the old ones start a program that has gone.
Remove-Shortcuts @($OldShortcutName, $InterimShortcutName)

# The Apps list shows the build's commit (VERSION.txt's "Commit : <hash>" line, shortened to seven characters). An
# older or hand-made VERSION.txt without that line falls back to its first line.
$version = 'local build'
$versionFile = Join-Path $Destination 'VERSION.txt'
if (Test-Path -LiteralPath $versionFile) {
  $lines = @(Get-Content -LiteralPath $versionFile)
  $commitLine = $lines | Where-Object { $_ -match '^\s*Commit\s*:\s*([0-9a-fA-F]{7,40})\s*$' } | Select-Object -First 1
  if ($commitLine -and $commitLine -match '^\s*Commit\s*:\s*([0-9a-fA-F]{7,40})') {
    $version = $Matches[1].Substring(0, 7).ToLowerInvariant()
  } elseif ($lines.Count -gt 0 -and $lines[0].Trim()) {
    $version = $lines[0].Trim()
  }
}
$installer = Join-Path $Destination 'install-windows.ps1'
New-Item -Path $RegistryKey -Force | Out-Null
$values = @{
  DisplayName = 'Lord Penwright KC Cricket 2027'
  DisplayVersion = $version
  Publisher = 'Lord Penwright KC Cricket 2027 (personal build)'
  InstallLocation = $Destination
  DisplayIcon = $icon
  UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$installer`" -Uninstall"
  NoModify = 1
  NoRepair = 1
}
foreach ($name in $values.Keys) {
  $type = if ($values[$name] -is [int]) { 'DWord' } else { 'String' }
  New-ItemProperty -Path $RegistryKey -Name $name -Value $values[$name] -PropertyType $type -Force | Out-Null
}

Say "Installed Lord Penwright KC Cricket 2027 to $Destination."
Say 'Start it from the Start menu or the desktop shortcut. Remove it from Settings > Apps.'
