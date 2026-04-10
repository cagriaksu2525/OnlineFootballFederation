#!/bin/bash
# Efootball Mobile - Build Onarma Betiği (FİNAL)
# Hata: ERR_UNKNOWN_FILE_EXTENSION (.ts) Fix

echo ">>> AGENT: Node 23 ve SDK 52 Onarımı Başlatılıyor..."

# 1. Eski ve bozuk dosyaları kazı
echo ">>> AGENT: Bozuk bağımlılıklar ve klasörler temizleniyor..."
rm -rf node_modules package-lock.json android

# 3. Bağımlılıkları kur (Scriptleri atla, Node 23 patlamasın)
echo ">>> AGENT: Bağımlılıklar yükleniyor..."
npm install --no-scripts

# 3. Expo bağımlılıklarını sabitle
echo ">>> AGENT: Expo versiyonları doğrulanıyor..."
npx expo install --fix

# 4. Native projeyi sıfırdan oluştur
echo ">>> AGENT: Android projesi oluşturuluyor (Prebuild)..."
npx expo prebuild --platform android --clean

# 6. APK Build
if [ -d "android" ]; then
    echo ">>> AGENT: APK Üretiliyor (Lütfen kapatmayın, 5-10 dk sürer)..."
    cd android
    ./gradlew assembleRelease
    cd ..
else
    echo "!!! HATA: Android klasörü oluşturulamadı. Üstteki hataları kontrol edin."
    exit 1
fi

echo -e "\n>>> İŞLEM TAMAMLANDI! <<<"
echo "APK Dosyanız Burada: /c/efootball-mobile/android/app/build/outputs/apk/release/app-release.apk"
