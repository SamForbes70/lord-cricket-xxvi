# Stage 11C (Windows CI only): presses a button in a window of a running process through Windows UI Automation, the
# way assistive technology does, so the WebView2 smoke test can use the EXE's own first-run notice. Exits 0 once the
# button was invoked; 1 if no such button appeared within the time limit.
param(
  [Parameter(Mandatory = $true)][int]$ProcessId,
  [Parameter(Mandatory = $true)][string]$Name,
  [int]$TimeoutSeconds = 30,
  # Where to save a picture of the window when the button is not found (diagnostics).
  [string]$Screenshot = ""
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root = [System.Windows.Automation.AutomationElement]::RootElement
$byProcess = New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::ProcessIdProperty), $ProcessId
$byButton = New-Object System.Windows.Automation.AndCondition @(
  (New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::ControlTypeProperty), ([System.Windows.Automation.ControlType]::Button)),
  (New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::NameProperty), $Name)
)
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
while ((Get-Date) -lt $deadline) {
  $windows = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $byProcess)
  foreach ($window in $windows) {
    $button = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $byButton)
    if ($button) {
      $pattern = $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
      $pattern.Invoke()
      Write-Host "Invoked '$Name' in '$($window.Current.Name)' (process $ProcessId)."
      exit 0
    }
  }
  Start-Sleep -Milliseconds 500
}
Write-Host "No button named '$Name' appeared in process $ProcessId within $TimeoutSeconds s."
# What UI Automation could see, for the log.
$windows = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $byProcess)
Write-Host "Top-level windows of process ${ProcessId}: $($windows.Count)"
foreach ($window in $windows) {
  Write-Host "  window '$($window.Current.Name)' class '$($window.Current.ClassName)'"
  $buttonCondition = New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::ControlTypeProperty), ([System.Windows.Automation.ControlType]::Button)
  foreach ($button in $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, $buttonCondition)) { Write-Host "    button '$($button.Current.Name)'" }
  if ($Screenshot) {
    try {
      Add-Type -AssemblyName System.Drawing
      $r = $window.Current.BoundingRectangle
      $bitmap = New-Object System.Drawing.Bitmap ([int]$r.Width), ([int]$r.Height)
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      $graphics.CopyFromScreen([int]$r.X, [int]$r.Y, 0, 0, $bitmap.Size)
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Screenshot) | Out-Null
      $bitmap.Save($Screenshot, [System.Drawing.Imaging.ImageFormat]::Png)
      $graphics.Dispose(); $bitmap.Dispose()
      Write-Host "  window picture: $Screenshot ($([int]$r.Width) x $([int]$r.Height) at $([int]$r.X),$([int]$r.Y))"
    } catch { Write-Host "  window picture failed: $($_.Exception.Message)" }
  }
}
exit 1
