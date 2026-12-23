@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js nao foi encontrado. Instale Node.js 22.12 ou superior.
  pause
  exit /b 1
)
echo Abra http://127.0.0.1:8080 no Chrome ou Edge.
node iniciar-local.cjs
pause
