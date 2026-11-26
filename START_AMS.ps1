# Athlete Monitoring System (AMS) - PowerShell 1-Click Launcher
Clear-Host
$Host.UI.RawUI.WindowTitle = "Athlete Monitoring System (AMS) - PowerShell Launcher"

Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "            ATHLETE MONITORING SYSTEM (AMS) - ELITE EDITION" -ForegroundColor Yellow
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Cek Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[X] ERROR: Node.js tidak terdeteksi di PATH sistem!" -ForegroundColor Red
    Read-Host "Tekan Enter untuk keluar..."
    exit 1
}
$nodeVersion = node -v
Write-Host "[V] Node.js terdeteksi: $nodeVersion" -ForegroundColor Green

# 2. Cek dependensi
if (-not (Test-Path "node_modules")) {
    Write-Host "[*] Menginstal dependensi root..." -ForegroundColor Yellow
    npm install
}

Write-Host ""
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "[*] Menjalankan Backend (Port 5000) & Frontend (Port 5173)..." -ForegroundColor White
Write-Host "[*] Browser akan otomatis terbuka di http://localhost:5173..." -ForegroundColor Green
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host ""

# Auto open browser in background after 4s
Start-Job -ScriptBlock {
    Start-Sleep -Seconds 4
    Start-Process "http://localhost:5173"
} | Out-Null

# Run dev
npm run dev
