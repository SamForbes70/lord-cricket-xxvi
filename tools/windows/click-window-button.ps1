# Stage 11C (Windows CI only): presses a button in a window of a running process through Windows UI Automation, the
# way assistive technology does, so the WebView2 smoke test can use the EXE's own first-run notice. Exits 0 once the
# button was invoked; 1 if no such button appeared within the time limit.
param(
  [Parameter(Mandatory = $true)][int]$ProcessId,
  [Parameter(Mandatory = $true)][string]$Name,
  [int]$TimeoutSeconds = 30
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
}
exit 1
