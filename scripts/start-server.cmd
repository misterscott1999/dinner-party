@echo off
rem Starts Dinner Party (the built app) on port 3000 and starts it again if it ever stops.
rem Run by the "Dinner Party" scheduled task when you sign in to Windows.
rem After changing code: npm run build, then restart the task (see README).
cd /d "%~dp0.."
if not exist data mkdir data
:loop
echo [%date% %time%] starting >> data\server.log
"C:\Program Files\nodejs\node.exe" node_modules\next\dist\bin\next start -H 0.0.0.0 -p 3000 >> data\server.log 2>&1
echo [%date% %time%] stopped with code %errorlevel%, restarting in 5 seconds >> data\server.log
ping -n 6 127.0.0.1 > nul
goto loop
