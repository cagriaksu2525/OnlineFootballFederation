# Efootball Mobile - Build Onarma Betiği (PowerShell)
# Hata: ERR_UNKNOWN_FILE_EXTENSION (.ts) Fix

Write-Host ">>> Node 22+ ve SDK 52 OnarÄ±mÄ± BaÅŸlatÄ±lÄ±yor..." -ForegroundColor Cyan

# Node v20 OnarÄ±mÄ±
$env:CI = "1"
Write-Host ">>> Bozuk dosyalar temizleniyor..." -ForegroundColor Yellow
if (Test-Path "node_modules") { Remove-Item -Recurse -Force node_modules }
if (Test-Path "package-lock.json") { Remove-Item -Force package-lock.json }
if (Test-Path "android") { Remove-Item -Recurse -Force android }

# 3. Bağımlılıkları kur
Write-Host ">>> Bağımlılıklar yükleniyor..." -ForegroundColor Cyan
npm install

# 4. Expo uyumluluğunu doğrula ve düzelt
Write-Host ">>> Expo versiyonları mühürleniyor..." -ForegroundColor Cyan
npx expo install --fix

# 5. Native projeyi sıfırdan kur
Write-Host ">>> Android projesi oluşturuluyor..." -ForegroundColor Cyan
npx expo prebuild --platform android --clean

# 6. APK Build
Write-Host ">>> APK Üretiliyor! (Lütfen bekleyin, bu işlem 5-10 dakika sürebilir)..." -ForegroundColor Magenta
cd android
./gradlew assembleRelease

Write-Host "`n>>> İŞLEM TAMAMLANDI! <<<" -ForegroundColor Green
Write-Host "APK Dosyanız Burada: C:\efootball-mobile\android\app\build\outputs\apk\release\app-release.apk" -ForegroundColor Yellow
