const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Config
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
    console.error("HATA: SUPABASE_SERVICE_ROLE_KEY .env dosyasında bulunamadı!");
    console.log("Lütfen .env dosyasına SUPABASE_SERVICE_ROLE_KEY=anahtar_buraya şeklinde ekleme yapın.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

const email = process.argv[2];
const newPassword = process.argv[3];

if (!email || !newPassword) {
    console.log("Kullanım: node scripts/admin_reset_password.js <email> <yeni_şifre>");
    console.log("Örnek: node scripts/admin_reset_password.js ardaidin04@gmail.com arda123");
    process.exit(1);
}

async function resetPassword() {
    console.log(`${email} kullanıcısı için şifre sıfırlanıyor...`);

    // 1. Kullanıcıyı ID'sine göre bulalım (opsiyonel ama güvenli)
    const { data: users, error: listError } = await supabase.auth.admin.listUsers();
    
    if (listError) {
        console.error("Kullanıcı listesi alınamadı:", listError.message);
        return;
    }

    const user = users.users.find(u => u.email === email);

    if (!user) {
        console.error(`HATA: ${email} adresine sahip kullanıcı bulunamadı.`);
        return;
    }

    console.log(`Kullanıcı bulundu (ID: ${user.id}). Şifre güncelleniyor...`);

    // 2. Şifreyi güncelle
    const { data, error } = await supabase.auth.admin.updateUserById(
        user.id,
        { password: newPassword }
    );

    if (error) {
        console.error("Şifre güncellenirken hata oluştu:", error.message);
    } else {
        console.log("-----------------------------------------");
        console.log("✅ BAŞARILI! Şifre başarıyla değiştirildi.");
        console.log(`Kullanıcı: ${email}`);
        console.log(`Yeni Şifre: ${newPassword}`);
        console.log("-----------------------------------------");
    }
}

resetPassword();
