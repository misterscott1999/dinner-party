# Registers the "Dinner Party" scheduled task: starts the app (hidden, no window) when this Windows user
# signs in, and restarts it if it stops. No admin rights and no stored password needed.
# (Starting before sign-in would need the "log on as a batch job" right or running as SYSTEM; we avoid
# SYSTEM because the app is reachable from the internet.)
# Run: powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1
$ErrorActionPreference = "Stop"
$script = Join-Path $PSScriptRoot "start-server.cmd"
$root = Split-Path $PSScriptRoot -Parent
$user = "$env:USERDOMAIN\$env:USERNAME"

# conhost --headless runs the console app with no window on screen.
$action = New-ScheduledTaskAction -Execute "conhost.exe" -Argument "--headless cmd.exe /c `"$script`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName "Dinner Party" -Description "Starts the Dinner Party family app on port 3000 when $user signs in." `
  -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
"Registered task 'Dinner Party' for $user"
