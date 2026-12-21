@echo off
setlocal
cd /d "%~dp0"
title Lazur Detail - сайт детейлинг-студии
set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE_EXE=%~dp0runtime\node.exe"
if not exist "%NODE_EXE%" (
  echo Node.js не найден. Установите Node.js 18+ с сайта nodejs.org или положите node.exe в папку runtime.
  pause
  exit /b 1
)
if not defined PORT set "PORT=3000"
echo.
echo  Запуск сайта Lazur Detail...
echo  Сайт:         http://localhost:%PORT%/
echo  Админ-панель: http://localhost:%PORT%/admin
echo  Остановка:    закройте это окно или нажмите Ctrl+C
echo.
if not defined LAZUR_NO_OPEN start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Milliseconds 1200; Start-Process 'http://localhost:%PORT%/'"
"%NODE_EXE%" server.js
echo.
echo Сервер остановлен.
pause
