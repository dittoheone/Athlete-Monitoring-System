@echo off
title Athlete Monitoring System (AMS) - Stop Server
color 0E
cls

echo ===============================================================================
echo            MENGHENTIKAN LAYANAN ATHLETE MONITORING SYSTEM (AMS)
echo ===============================================================================
echo.
echo  [*] Memeriksa dan membersihkan proses di Port 5000 dan Port 5173...

:: Hentikan proses di Port 5000 (Backend)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>nul
    echo  [V] Port 5000 (Backend) berhasil dihentikan (PID: %%a).
)

:: Hentikan proses di Port 5173 (Frontend)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>nul
    echo  [V] Port 5173 (Frontend) berhasil dihentikan (PID: %%a).
)

echo.
echo ===============================================================================
echo  [V] Seluruh port dan proses AMS telah bersih dan berhasil dihentikan!
echo ===============================================================================
echo.
pause
