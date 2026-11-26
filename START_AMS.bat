@echo off
title Athlete Monitoring System (AMS) - 1-Click Launcher
color 0B
cls

echo ===============================================================================
echo            ATHLETE MONITORING SYSTEM (AMS) - ELITE EDITION
echo ===============================================================================
echo.
echo  [*] Memeriksa lingkungan sistem...

:: 1. Periksa Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    color 0C
    echo  [X] ERROR: Node.js tidak ditemukan! Silakan instal Node.js terlebih dahulu.
    echo.
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo  [V] Node.js terdeteksi: %NODE_VER%

:: 2. Periksa npm dependencies di root
if not exist "node_modules\" (
    echo  [*] Menginstal dependensi root...
    call npm install
)

if not exist "backend\node_modules\" (
    echo  [*] Menginstal dependensi backend...
    cd backend && call npm install && cd ..
)

if not exist "frontend\node_modules\" (
    echo  [*] Menginstal dependensi frontend...
    cd frontend && call npm install && cd ..
)

echo.
echo ===============================================================================
echo  [*] Menjalankan Server Backend (Port 5000) ^& Frontend Vite (Port 5173)...
echo  [*] Browser akan terbuka otomatis dalam beberapa detik!
echo ===============================================================================
echo.

:: 3. Jalankan auto-open browser di background (tunggu 4 detik agar Vite siap)
start /b "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:5173"

:: 4. Jalankan Fullstack System via Concurrently
call npm run dev

echo.
echo  [*] Server dihentikan.
pause
