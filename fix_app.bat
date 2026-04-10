@echo off
set EXPO_NO_CACHE=1
echo Temizlik ve Onarim basliyor...
rmdir /s /q .expo 2>nul
rmdir /s /q node_modules 2>nul
echo Eski dosyalar silindi.
echo Bağımlılıklar onarilip yükleniyor (npm install)...
call npm install
echo Expo spesifik onarimlar yapiliyor...
call npx expo install --fix
echo Islem tamamlandi!
echo [Ipuclari]
echo 1. Normal baslatma: npx expo start --clear
echo 2. Hizli yerel baglanti (LAN): npx expo start --clear --lan
echo 3. Uzaktan baglanti (NGROK): .\fix_ngrok.ps1
pause
