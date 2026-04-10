param([string]$authtoken)

# Ngrok Fix Script for Windows
# This script kills stuck processes, clears cache, and sets the tunnel region to EU.

Write-Host "Cleaning up Ngrok and Expo processes..." -ForegroundColor Cyan

# 1. Kill ngrok and expo processes
$env:EXPO_NO_CACHE = "1"
Write-Host "Checking for stuck processes..."
taskkill /F /IM ngrok.exe /T 2>$null
taskkill /F /IM node.exe /T 2>$null

# 2. Clear Expo cache
if (Test-Path ".expo") {
    Write-Host "Removing .expo cache..."
    Remove-Item -Recurse -Force ".expo"
}

# 3. Set Region to EU (more stable for your location)
$env:EXPO_TUNNEL_REGION = "eu"
Write-Host "Tunnel region set to 'eu'." -ForegroundColor Green

# --------------------------------------------------
Write-Host "Authtoken yapilandirmasi kontrol ediliyor..."
# Eger authtoken argüman olarak verilirse onu kullan

if ($authtoken) {
    Write-Host "Authtoken ayarlanıyor..."
    .\node_modules\.bin\ngrok.cmd authtoken $authtoken
}
else {
    Write-Host "Ipucu: Authtoken eklemek için scripti şöyle çalıştırabilirsiniz:" -ForegroundColor Yellow
    Write-Host ".\fix_ngrok.ps1 -authtoken SİZİN_TOKENİNİZ" -ForegroundColor Yellow
}
Write-Host "--------------------------------------------------"

Write-Host "Starting expo with tunnel..." -ForegroundColor Cyan
npx expo start --tunnel --clear
