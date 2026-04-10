@echo off
setlocal
set EXPO_NO_CACHE=1
echo ==========================================
echo EXPO FINAL RESTORE - STABLE SDK 52 lux.
echo ==========================================

echo [1/5] Eski surecler temizleniyor...
taskkill /F /IM node.exe /T >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8081') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo [2/5] Onbellek ve .expo klasoru temizleniyor...
if exist .expo rmdir /s /q .expo

echo [3/5] Paketler stabil versiyonlara yukleniyor...
echo [!] Lutfen bekleyin, bu islem biraz surebilir...
call npm install --no-audit --no-fund

echo [4/5] LAN MODUNDA BASLATILIYOR (192.168.1.13)
echo [!] Eger uygulama acilmazsa telefondaki Expo Go'yu kapatip tekrar acin.
npx expo start --clear --lan

pause
