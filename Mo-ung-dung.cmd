@echo off
setlocal
cd /d "%~dp0"
set "runtime=node"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul && goto run
for /d %%D in ("%LOCALAPPDATA%\Author Software\nvm\installs\v*") do (
 if exist "%%~fD\node.exe" (
  "%%~fD\node.exe" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul && (
   set "runtime=%%~fD\node.exe"
   goto run
  )
 )
)
echo Can Node.js 22 tro len. Tai tu https://nodejs.org/
pause
exit /b 1
:run
"%runtime%" app.mjs
pause
