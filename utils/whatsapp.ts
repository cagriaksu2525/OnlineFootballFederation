import { Alert, Linking } from 'react-native';

export const handleOpenWhatsApp = (phoneNumber: string | null | undefined, opponentName: string, tournamentName?: string, customMessage?: string) => {
    if (!phoneNumber) {
        Alert.alert("Hata", "Telefon numarası bulunamadı.");
        return;
    }

    // Telefon numarasını temizle (sadece rakamlar kalsın, boşluk veya özel karakter olmasın)
    let cleanedNumber = phoneNumber.replace(/\D/g, '');

    // Eğer numara '+' ile başlamıyorsa, başına Türkiye kodu ekle (+90)
    // Ama cleanedNumber zaten rakam dizisi olduğu için sadece 10 haneliyse başına 90 ekleyebiliriz
    if (cleanedNumber.length === 10) {
        cleanedNumber = '90' + cleanedNumber;
    } else if (cleanedNumber.length === 11 && cleanedNumber.startsWith('0')) {
        cleanedNumber = '90' + cleanedNumber.substring(1);
    }

    // Mesaj içeriğini oluştur (Eğer özel mesaj varsa onu kullan, yoksa varsayılanı kullan)
    const message = customMessage || `Selam! ${tournamentName ? `${tournamentName} turnuvasında` : 'ONLINE FOOTBALL FEDERATION turnuvasında'} maçımız var, ne zaman oynayabiliriz?`;

    // Hem mobile app hem de web fallback için whatsapp URL'i oluştur
    const url = `whatsapp://send?phone=${cleanedNumber}&text=${encodeURIComponent(message)}`;
    const webUrl = `https://wa.me/${cleanedNumber}?text=${encodeURIComponent(message)}`;

    // Öncelikle uygulamanın yüklü olup olmadığını kontrol et
    Linking.canOpenURL(url).then(supported => {
        if (supported) {
            return Linking.openURL(url);
        } else {
            // Eğer uygulama yoksa wa.me linkini browser'da aç
            return Linking.openURL(webUrl);
        }
    }).catch(err => {
        console.error("WhatsApp Error:", err);
        // Hata durumunda direkt wa.me linkini dene
        Linking.openURL(webUrl).catch(() => {
            Alert.alert(
                "Hata",
                "WhatsApp açılamadı. Lütfen WhatsApp'ın yüklü olduğundan emin olun."
            );
        });
    });
};
