# Rebuild and restart Dinner Party after a code change.
#   powershell -ExecutionPolicy Bypass -File scripts\rebuild.ps1
# Stopping the scheduled task alone can leave start-server.cmd's restart loop running without its
# console, and then every restart fails instantly (code -1073741502). So stop the loop and node too.
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

Stop-ScheduledTask -TaskName "Dinner Party" -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" |
  Where-Object { $_.CommandLine -like "*start-server.cmd*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }

# Build warnings go to stderr; with "Stop" above, PowerShell would treat them as errors and quit
# here, leaving the app down. Judge the build by its exit code instead.
$ErrorActionPreference = "Continue"
npm run build
$ErrorActionPreference = "Stop"
if ($LASTEXITCODE -ne 0) { Write-Host "Build failed; the app is NOT running. Fix the error and run this again." -ForegroundColor Red; exit 1 }

Start-ScheduledTask -TaskName "Dinner Party"
foreach ($i in 1..20) {
  Start-Sleep 1
  try { if ((Invoke-WebRequest http://localhost:3000/login -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200) { Write-Host "Dinner Party is running." -ForegroundColor Green; exit 0 } } catch {}
}
Write-Host "The app didn't answer within 20 seconds. Check data\server.log." -ForegroundColor Red
exit 1
