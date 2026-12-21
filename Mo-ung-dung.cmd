@echo off
setlocal
set "NODE_ENV=development"
set "APP_MODE=local"
set "KH_TEXT_LIVE=0"
set "HOST=127.0.0.1"
if not defined PORT if not defined KH_PORT set "PORT=4287"
cd /d "%~dp0"
set "runtime=node"
node -e "require('node:sqlite').backup || process.exit(1); process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul && goto run
for /d %%D in ("%LOCALAPPDATA%\Author Software\nvm\installs\v*") do (
 if exist "%%~fD\node.exe" (
  "%%~fD\node.exe" -e "require('node:sqlite').backup || process.exit(1); process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul && (
   set "runtime=%%~fD\node.exe"
   goto run
  )
 )
)
echo Can Node.js 22.16+ ho tro node:sqlite backup. Tai tu https://nodejs.org/
pause
exit /b 1
:run
"%runtime%" app.mjs --local-launcher
if errorlevel 1 (
 pause
 exit /b 1
)
exit /b 0
