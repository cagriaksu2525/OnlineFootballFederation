import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { handleOpenWhatsApp } from '../../utils/whatsapp';
import { countries, Country } from '../../utils/countries';
import * as SecureStore from 'expo-secure-store';
import { FlatList } from 'react-native';


export default function ProfileScreen() {
    const router = useRouter();
    const [teamName, setTeamName] = useState('');
    const [userName, setUserName] = useState('Yükleniyor...');
    const [userRole, setUserRole] = useState('Üye');
    const [isAdmin, setIsAdmin] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [userClanId, setUserClanId] = useState<string | null>(null);
    const [showNotifications, setShowNotifications] = useState(false);
    const [phoneNumber, setPhoneNumber] = useState('');
    const [isEditingPhone, setIsEditingPhone] = useState(false);
    const [stats, setStats] = useState({ o: 0, g: 0, b: 0, m: 0, a: 0, y: 0 });
    const [supportPhone, setSupportPhone] = useState('905307433230');
    const [isSupportModalVisible, setIsSupportModalVisible] = useState(false);
    const [tempSupportPhone, setTempSupportPhone] = useState('');
    const [showCountryPicker, setShowCountryPicker] = useState(false);
    const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusType, setStatusType] = useState<'success' | 'error'>('success');
    const [statusMsg, setStatusMsg] = useState('');

    const showStatus = (type: 'success' | 'error', msg: string) => {
        setStatusType(type);
        setStatusMsg(msg);
        setShowStatusModal(true);
    };

    const filteredCountries = countries.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        c.dial_code.includes(searchQuery)
    );



    useEffect(() => {
        fetchProfile();
        fetchNotifications();
        fetchSupportPhone();
        const listener = setupNotificationListener();

        return () => {
            listener.then(unsubscribe => unsubscribe && unsubscribe());
        };
    }, []);

    const setupNotificationListener = async () => {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') return () => { };

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return () => { };

        const channel = supabase
            .channel('public:notifications_profile')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'notifications',
                },
                () => {
                    fetchNotifications();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    };

    const fetchNotifications = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // 1. Private Notifications
        const { data: privData } = await supabase
            .from('notifications')
            .select('*')
            .eq('user_id', user.id)
            .eq('is_read', false);

        // 2. Global Announcements
        const { data: globalData } = await supabase
            .from('system_announcements')
            .select('*')
            .eq('active', true);

        let combined: any[] = [...(privData || [])];
        
        if (globalData) {
            // Filter out global announcements that the user has already seen/dismissed
            const activeGlobals = [];
            for (const g of globalData) {
                const seenId = await SecureStore.getItemAsync(`seen_announcement_${g.id}`);
                if (!seenId) {
                    activeGlobals.push({
                        ...g,
                        type: 'system_announcement',
                        is_global: true,
                        data: { image_url: g.image_url }
                    });
                }
            }
            combined = [...combined, ...activeGlobals];
        }

        // Sort by date newest first
        combined.sort((a, b) => 
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        setNotifications(combined);
    };

    const handleJoinTournament = async (notif: any) => {
        const tournament_id = notif.data?.tournament_id;
        if (!tournament_id) {
            Alert.alert("Hata", "Davetiye verisi eksik veya bozuk.");
            return;
        }
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        setLoading(true);
        try {
            const { error: partErr } = await supabase
                .from('tournament_participants')
                .insert([{ tournament_id, profile_id: user.id, status: 'confirmed' }]);

            if (partErr) {
                if (partErr.code === '23505') {
                    showStatus('success', "Zaten bu turnuvaya katıldınız.");
                } else {
                    throw partErr;
                }
            } else {
                showStatus('success', "Turnuvaya başarıyla katıldınız!");
            }

            await supabase
                .from('notifications')
                .update({ is_read: true })
                .eq('id', notif.id);

            fetchNotifications();
        } catch (error: any) {
            showStatus('error', "Katılım hatası: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteNotification = async (id: string, isGlobal?: boolean) => {
        if (isGlobal) {
            // For global announcements, we mark it as seen locally
            await SecureStore.setItemAsync(`seen_announcement_${id}`, 'true');
            setNotifications(prev => prev.filter(n => n.id !== id));
            return;
        }

        const { error } = await supabase
            .from('notifications')
            .delete()
            .eq('id', id);

        if (error) {
            showStatus('error', "Mesaj silinemedi.");
        } else {
            setNotifications(notifications.filter(n => n.id !== id));
        }
    };

    const fetchProfile = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data, error } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();

                if (error) throw error;

                if (data) {
                    setTeamName(data.team_name || 'TAKIM_ADI_YOK');
                    setUserName(data.full_name || user.email?.split('@')[0]);
                    setAvatarUrl(data.avatar_url);
                    
                    const storedPhone = data.phone_number || '';
                    if (storedPhone) {
                        // Match country from dial code (sort by length descending to match +994 before +9)
                        const sortedCountries = [...countries].sort((a, b) => b.dial_code.length - a.dial_code.length);
                        const matched = sortedCountries.find(c => 
                            storedPhone.startsWith(c.dial_code.replace('+', ''))
                        );

                        if (matched) {
                            setSelectedCountry(matched);
                            setPhoneNumber(storedPhone.substring(matched.dial_code.replace('+', '').length));
                        } else {
                            setPhoneNumber(storedPhone);
                        }
                    } else {
                        setPhoneNumber('');
                    }

                    // Hesaplama: Kullanıcının tamamlanmış FAST turnuva maçlarını getir
                    const { data: matches } = await supabase
                        .from('tournament_fixtures')
                        .select('home_team_id, away_team_id, home_score, away_score, tournaments!inner(is_clan)')
                        .eq('status', 'finished')
                        .eq('tournaments.is_clan', false)
                        .or(`home_team_id.eq.${user.id},away_team_id.eq.${user.id}`);

                    if (matches) {
                        let o = 0, g = 0, b = 0, m = 0, a = 0, y = 0;
                        matches.forEach((match: any) => {
                            if (match.home_score === null || match.away_score === null) return;
                            o++;
                            const isHome = match.home_team_id === user.id;
                            const myScore = isHome ? match.home_score : match.away_score;
                            const oppScore = isHome ? match.away_score : match.home_score;

                            a += myScore;
                            y += oppScore;

                            if (myScore > oppScore) {
                                g++;
                            } else if (myScore === oppScore) {
                                b++;
                            } else {
                                m++;
                            }
                        });
                        setStats({ o, g, b, m, a, y });
                    } else {
                        setStats({ o: 0, g: 0, b: 0, m: 0, a: 0, y: 0 });
                    }

                    const roleVal = data.role?.toLowerCase() || '';
                    const isSuperAdmin = roleVal.includes('admin') || roleVal.includes('yönetici') || roleVal.includes('fede');
                    const isAssistant = roleVal === 'assistant' || roleVal === 'yardımcı';

                    setIsAdmin(isSuperAdmin || isAssistant);

                    if (isSuperAdmin) {
                        setUserRole('Federasyon Yöneticisi');
                    } else if (isAssistant) {
                        if (data.clan_id) {
                            setUserRole('Klan Yardımcısı');
                            setUserClanId(data.clan_id);
                        } else {
                            setUserRole('Federasyon Yardımcısı');
                        }
                    }

                    if (data.clan_id) {
                        const { data: clan } = await supabase
                            .from('clans')
                            .select('captain_id')
                            .eq('id', data.clan_id)
                            .single();

                        const isOwnerCaptain = clan && clan.captain_id === user.id;

                        if (isOwnerCaptain) {
                            setUserRole('Klan Kaptanı');
                            setUserClanId(data.clan_id);
                        } else if (isAssistant && data.clan_id) {
                            setUserRole('Klan Yardımcısı');
                            setUserClanId(data.clan_id);
                        } else if (!isSuperAdmin && !isAssistant) {
                            setUserRole('Klan Üyesi');
                            setUserClanId(data.clan_id);
                        }
                    } else if (!isSuperAdmin && !isAssistant) {
                        setUserRole('Misafir Üye');
                    }
                }
            }
        } catch (error) {
            console.error('Profil yükleme hatası:', error);
        } finally {
            setLoading(false);
        }
    };

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            uploadAvatar(result.assets[0]);
        }
    };

    const uploadAvatar = async (asset: any) => {
        setUploading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const fileName = `avatar_${user.id}_${Date.now()}.jpg`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, decode(asset.base64), {
                    contentType: 'image/jpeg',
                    upsert: true
                });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl })
                .eq('id', user.id);

            if (updateError) throw updateError;

            setAvatarUrl(publicUrl);
            showStatus('success', "Profil resmi/Logo güncellendi! 📸");
        } catch (error: any) {
            console.error("Upload error:", error);
            showStatus('error', "Yükleme başarısız: " + error.message);
        } finally {
            setUploading(false);
        }
    };

    const handleSaveTeamName = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { error } = await supabase
                .from('profiles')
                .update({ team_name: teamName })
                .eq('id', user.id);

            if (error) throw error;
            setIsEditing(false);
        } catch (error) {
            showStatus('error', 'Takım adı kaydedilemedi.');
        }
    };

    const handleSavePhoneNumber = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const cleaned = phoneNumber.replace(/\D/g, '');
            const fullPhone = `${selectedCountry.dial_code.replace('+', '')}${cleaned}`;

            const { error } = await supabase
                .from('profiles')
                .update({ phone_number: fullPhone })
                .eq('id', user.id);

            if (error) throw error;
            setIsEditingPhone(false);
            showStatus('success', 'Telefon numaranız güncellendi.');
        } catch (error: any) {
            showStatus('error', 'Telefon numarası kaydedilemedi: ' + error.message);
        }
    };

    const handleSignOut = async () => {
        await supabase.auth.signOut();
        router.replace('/auth/login');
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            "Hesabı Sil",
            "Hesabınızı ve tüm verilerinizi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.",
            [
                { text: "Vazgeç", style: "cancel" },
                { 
                    text: "Evet, Sil", 
                    style: "destructive", 
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const { data: { user } } = await supabase.auth.getUser();
                            if (user) {
                                // 1. Delete profile first (RLS should allow if it's the user's own profile)
                                await supabase.from('profiles').delete().eq('id', user.id);
                            }
                            // 2. Sign out
                            await supabase.auth.signOut();
                            router.replace('/auth/login');
                            Alert.alert("Başarılı", "Hesabınızın silinmesi için talep alındı ve oturumunuz kapatıldı.");
                        } catch (err: any) {
                            Alert.alert("Hata", "Hesap silinirken bir hata oluştu: " + err.message);
                        } finally {
                            setLoading(false);
                        }
                    } 
                }
            ]
        );
    };

    const fetchSupportPhone = async () => {
        try {
            const { data, error } = await supabase
                .from('federation_settings')
                .select('support_phone')
                .single();
            if (data && data.support_phone) {
                setSupportPhone(data.support_phone);
            }
        } catch (error) {
            console.log("Support phone fetch failed:", error);
        }
    };

    const handleSaveSupportPhone = async (num: string) => {
        try {
            const cleaned = num.replace(/\D/g, '');
            if (cleaned.length < 10) {
                Alert.alert("Hata", "Lütfen geçerli bir numara girin.");
                return;
            }

            const { error } = await supabase
                .from('federation_settings')
                .upsert({ id: 1, support_phone: cleaned });

            if (error) {
                if (error.message.includes('column "support_phone" does not exist') || error.message.includes('not found')) {
                    throw new Error("Veritabanında 'support_phone' sütunu bulunamadı. Lütfen SQL komutunu çalıştırın.");
                }
                throw error;
            }
            setSupportPhone(cleaned);
            showStatus('success', "Destek hattı güncellendi! ✅");
        } catch (error: any) {
            showStatus('error', "Kaydedilemedi: " + error.message);
        }
    };

    const handleSupportPress = () => {
        if (isAdmin) {
            Alert.alert(
                "Canlı Destek Yönetimi",
                "Bir işlem seçin:",
                [
                    { text: "WhatsApp'ı Aç", onPress: () => handleOpenWhatsApp(supportPhone, "Destek", "Genel Destek", "Merhaba, bir konu hakkında destek almak istiyorum.") },
                    {
                        text: "Numarayı Güncelle",
                        onPress: () => {
                            setTempSupportPhone(supportPhone);
                            setIsSupportModalVisible(true);
                        }
                    },

                    { text: "İptal", style: "cancel" }
                ]
            );
        } else {
            handleOpenWhatsApp(supportPhone, "Destek", "Genel Destek", "Merhaba, bir konu hakkında destek almak istiyorum.");
        }
    };



    if (loading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} bounces={false}>
            {/* Premium Header */}
            <LinearGradient
                colors={['#1E293B', '#0F172A']}
                style={styles.premiumHeader}
            >
                <View style={styles.headerTop}>
                    <Text style={styles.headerTitle}>PROFİL</Text>
                    {isAdmin && (
                        <View style={styles.adminBadge}>
                            <Ionicons name="shield-checkmark" size={12} color="#00C2FF" />
                            <Text style={styles.adminBadgeText}>FEDERASYON</Text>
                        </View>
                    )}
                </View>

                <View style={styles.profileMain}>
                    <TouchableOpacity onPress={pickImage} style={styles.avatarWrapper}>
                        <View style={styles.avatarContainer}>
                            {uploading ? (
                                <ActivityIndicator color={Colors.primary} />
                            ) : avatarUrl ? (
                                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                            ) : (
                                <Ionicons name="person" size={40} color="#475569" />
                            )}
                            <View style={styles.editAvatarBadge}>
                                <Ionicons name="camera" size={14} color="#FFF" />
                            </View>
                        </View>
                    </TouchableOpacity>

                    <View style={styles.nameSection}>
                        <Text style={styles.userNameText}>{userName}</Text>
                        <View style={styles.clanTagRow}>
                            <Ionicons name="medal" size={12} color={Colors.primary} />
                            <Text style={styles.clanTagText}>{userRole.toUpperCase()}</Text>
                        </View>
                    </View>

                    {isAdmin && (
                        <TouchableOpacity
                            style={styles.adminEntryBtn}
                            onPress={() => router.push('/admin/dashboard')}
                        >
                            <Ionicons name="settings" size={20} color="#FFF" />
                        </TouchableOpacity>
                    )}
                </View>
            </LinearGradient>

            <View style={styles.content}>
                {/* Stats Row */}
                <View style={styles.statsContainer}>
                    <View style={[styles.statBox, { borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }]}>
                        <Text style={styles.statValue}>{stats.o}</Text>
                        <Text style={styles.statLabel}>O</Text>
                    </View>
                    <View style={[styles.statBox, { borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }]}>
                        <Text style={[styles.statValue, { color: Colors.success }]}>{stats.g}</Text>
                        <Text style={styles.statLabel}>G</Text>
                    </View>
                    <View style={[styles.statBox, { borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }]}>
                        <Text style={[styles.statValue, { color: '#EAB308' }]}>{stats.b}</Text>
                        <Text style={styles.statLabel}>B</Text>
                    </View>
                    <View style={[styles.statBox, { borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }]}>
                        <Text style={[styles.statValue, { color: Colors.error }]}>{stats.m}</Text>
                        <Text style={styles.statLabel}>M</Text>
                    </View>
                    <View style={[styles.statBox, { borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }]}>
                        <Text style={[styles.statValue, { color: '#38BDF8' }]}>{stats.a}</Text>
                        <Text style={styles.statLabel}>A</Text>
                    </View>
                    <View style={styles.statBox}>
                        <Text style={[styles.statValue, { color: '#F472B6' }]}>{stats.y}</Text>
                        <Text style={styles.statLabel}>Y</Text>
                    </View>
                </View>


                {/* Info Cards */}
                <View style={styles.premiumCard}>
                    <Text style={styles.cardHeader}>ÜYELİK BİLGİLERİ</Text>

                    <View style={styles.infoRow}>
                        <View style={styles.infoIconWrapper}>
                            <View style={[styles.infoIconCircle, { backgroundColor: 'rgba(0, 194, 255, 0.1)' }]}>
                                <Ionicons name="person" size={18} color={Colors.primary} />
                            </View>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.infoLabel}>TAKIM ADI</Text>
                            {isEditing ? (
                                <TextInput
                                    style={styles.premiumInput}
                                    value={teamName}
                                    onChangeText={setTeamName}
                                    autoFocus
                                    placeholder="Takım adı girin"
                                    placeholderTextColor="#475569"
                                />
                            ) : (
                                <Text style={styles.infoValue}>{teamName}</Text>
                            )}
                        </View>
                        <TouchableOpacity
                            onPress={() => isEditing ? handleSaveTeamName() : setIsEditing(true)}
                            style={styles.editButton}
                        >
                            <Ionicons name={isEditing ? "checkmark" : "create-outline"} size={20} color={isEditing ? Colors.success : "#64748B"} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.infoRow}>
                        <View style={styles.infoIconWrapper}>
                            <View style={[styles.infoIconCircle, { backgroundColor: 'rgba(34, 197, 94, 0.1)' }]}>
                                <Ionicons name="logo-whatsapp" size={18} color="#22C55E" />
                            </View>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.infoLabel}>WHATSAPP NUMARASI</Text>
                            {isEditingPhone ? (
                                <View style={styles.whatsappEditContainer}>
                                    <TouchableOpacity 
                                        style={styles.countryEditBtn}
                                        onPress={() => setShowCountryPicker(true)}
                                    >
                                        <Text style={styles.countryFlagText}>{selectedCountry.flag}</Text>
                                        <Text style={styles.dialCodeText}>{selectedCountry.dial_code}</Text>
                                        <Ionicons name="chevron-down" size={12} color="#64748B" />
                                    </TouchableOpacity>
                                    <TextInput
                                        style={styles.phoneEditInput}
                                        value={phoneNumber}
                                        onChangeText={setPhoneNumber}
                                        placeholder="530XXXXXXX"
                                        placeholderTextColor="#475569"
                                        keyboardType="phone-pad"
                                        autoFocus
                                    />
                                </View>
                            ) : (
                                <Text style={[styles.infoValue, !phoneNumber && { color: '#475569', opacity: 0.6 }]}>
                                    {phoneNumber ? `${selectedCountry.dial_code} ${phoneNumber}` : 'Numara eklenmemiş'}
                                </Text>
                            )}
                            <Text style={styles.infoSubtext}>* Maçlarda rakipleriniz görebilir.</Text>
                        </View>
                        <TouchableOpacity
                            onPress={() => isEditingPhone ? handleSavePhoneNumber() : setIsEditingPhone(true)}
                            style={styles.editButton}
                        >
                            <Ionicons name={isEditingPhone ? "checkmark" : "create-outline"} size={20} color={isEditingPhone ? Colors.success : "#64748B"} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Canlı Destek Button */}
                <TouchableOpacity
                    style={[styles.premiumCard, styles.supportRow]}
                    onPress={handleSupportPress}
                >
                    <View style={styles.messageRowLeft}>
                        <View style={styles.whatsappIconCircle}>
                            <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                        </View>
                        <Text style={styles.messageRowText}>CANLI DESTEK</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#64748B" />
                </TouchableOpacity>



                {/* Notifications Row */}

                <TouchableOpacity
                    style={[styles.premiumCard, styles.messageRow]}
                    onPress={() => setShowNotifications(!showNotifications)}
                >
                    <View style={styles.messageRowLeft}>
                        <Ionicons name="mail-outline" size={24} color={Colors.primary} />
                        <Text style={styles.messageRowText}>MESAJLARIM</Text>
                    </View>
                    <View style={styles.messageRowRight}>
                        {notifications.length > 0 && (
                            <View style={styles.badge}>
                                <Text style={styles.badgeText}>{notifications.length}</Text>
                            </View>
                        )}
                        <Ionicons
                            name={showNotifications ? "chevron-up" : "chevron-down"}
                            size={20}
                            color="#64748B"
                        />
                    </View>
                </TouchableOpacity>

                {showNotifications && (
                    <View style={styles.notificationsContainer}>
                        {notifications.length === 0 ? (
                            <Text style={styles.emptyText}>Henüz bir mesajınız yok.</Text>
                        ) : (
                            notifications.map((notif) => (
                                <View key={notif.id} style={styles.notificationCard}>
                                    <View style={styles.notifIcon}>
                                        <Ionicons
                                            name={
                                                notif.type === 'tournament_invitation' ? "trophy" :
                                                    notif.type === 'clan_join_request' ? "shield" : 
                                                    notif.type === 'system_announcement' ? "megaphone" : "notifications"
                                            }
                                            size={20}
                                            color={notif.type === 'clan_join_request' ? '#EAB308' : Colors.primary}
                                        />
                                    </View>
                                    <View style={styles.notifContent}>
                                        <View style={styles.notifHeader}>
                                            <Text style={styles.notifTitle}>{notif.title}</Text>
                                            <TouchableOpacity onPress={() => handleDeleteNotification(notif.id, notif.is_global)}>
                                                <Ionicons name="trash-outline" size={18} color={Colors.error} />
                                            </TouchableOpacity>
                                        </View>
                                        <Text style={styles.notifMessage}>{notif.message}</Text>

                                        {notif.data?.image_url && (
                                            <Image 
                                                source={{ uri: notif.data.image_url }} 
                                                style={styles.notifImage}
                                                resizeMode="cover"
                                            />
                                        )}

                                        {(notif.type === 'tournament_invitation' || notif.type === 'clan_join_request') && (
                                            <View style={styles.notifActions}>
                                                <TouchableOpacity
                                                    style={styles.joinBtn}
                                                    onPress={async () => {
                                                        if (notif.type === 'tournament_invitation') {
                                                            handleJoinTournament(notif);
                                                        } else {
                                                            const clanId = notif.data?.clan_id;
                                                            await supabase.from('notifications').update({ is_read: true }).eq('id', notif.id);
                                                            fetchNotifications();
                                                            if (clanId) router.push(`/clans/${clanId}`);
                                                        }
                                                    }}
                                                >
                                                    <Text style={styles.joinBtnText}>GİT / KATIL</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    style={styles.rejectBtn}
                                                    onPress={async () => {
                                                        await supabase.from('notifications').update({ is_read: true }).eq('id', notif.id);
                                                        fetchNotifications();
                                                    }}
                                                >
                                                    <Text style={styles.rejectBtnText}>SİL</Text>
                                                </TouchableOpacity>
                                            </View>
                                        )}
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                )}

                {/* Account Section */}
                <View style={[styles.accountSection, { flexDirection: 'column', gap: 15 }]}>
                    <TouchableOpacity onPress={handleSignOut} style={styles.smallSignOut}>
                        <Ionicons name="log-out-outline" size={22} color="#EF4444" />
                        <Text style={styles.signOutText}>Çıkış Yap</Text>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={handleDeleteAccount} style={[styles.smallSignOut, { backgroundColor: 'transparent', borderColor: 'rgba(239, 68, 68, 0.4)' }]}>
                        <Ionicons name="trash-outline" size={20} color="#EF4444" />
                        <Text style={styles.signOutText}>Hesabımı Sil</Text>
                    </TouchableOpacity>
                    
                    <Text style={styles.versionText}>v1.2.5</Text>
                </View>
            </View>

            {/* Premium Status Modal */}
            <Modal
                visible={showStatusModal}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowStatusModal(false)}
            >
                <View style={styles.statusOverlay}>
                    <View style={styles.statusContent}>
                        <View style={[
                            styles.statusIconWrapper, 
                            { backgroundColor: statusType === 'success' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)' }
                        ]}>
                            <Ionicons 
                                name={statusType === 'success' ? "checkmark-circle" : "alert-circle"} 
                                size={48} 
                                color={statusType === 'success' ? "#22C55E" : "#EF4444"} 
                            />
                        </View>
                        
                        <Text style={styles.statusTitle}>
                            {statusType === 'success' ? 'BAŞARILI' : 'HATA'}
                        </Text>
                        
                        <Text style={styles.statusMessage}>{statusMsg}</Text>
                        
                        <TouchableOpacity 
                            style={[
                                styles.statusButton,
                                { backgroundColor: statusType === 'success' ? '#22C55E' : '#EF4444' }
                            ]}
                            onPress={() => setShowStatusModal(false)}
                        >
                            <Text style={styles.statusButtonText}>TAMAM</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Support Number Update Modal */}
            <Modal
                visible={isSupportModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setIsSupportModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Ionicons name="logo-whatsapp" size={24} color="#22C55E" />
                            <Text style={styles.modalTitle}>Destek Hattını Güncelle</Text>
                        </View>

                        <Text style={styles.modalLabel}>Yeni Numarayı Girin:</Text>
                        <TextInput
                            style={styles.modalInput}
                            value={tempSupportPhone}
                            onChangeText={setTempSupportPhone}
                            keyboardType="phone-pad"
                            placeholder="90530..."
                            placeholderTextColor="#64748B"
                            autoFocus
                        />
                        <Text style={styles.modalSubtext}>* Sadece rakam giriniz (Ülke kodu dahil).</Text>

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={styles.modalCancelBtn}
                                onPress={() => setIsSupportModalVisible(false)}
                            >
                                <Text style={styles.modalCancelText}>Vazgeç</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.modalSaveBtn}
                                onPress={() => {
                                    handleSaveSupportPhone(tempSupportPhone);
                                    setIsSupportModalVisible(false);
                                }}
                            >
                                <Text style={styles.modalSaveText}>Kaydet</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Country Picker Modal */}
            <Modal
                visible={showCountryPicker}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowCountryPicker(false)}
            >
                <View style={styles.countryPickerOverlay}>
                    <View style={styles.countryPickerContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Ülke Seçin</Text>
                            <TouchableOpacity onPress={() => setShowCountryPicker(false)}>
                                <Ionicons name="close" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                        
                        <View style={styles.searchContainer}>
                            <Ionicons name="search" size={20} color="#64748B" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Ülke veya kod ara..."
                                placeholderTextColor="#64748B"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                autoFocus
                            />
                        </View>

                        <FlatList
                            data={filteredCountries}
                            keyExtractor={(item) => item.code}
                            renderItem={({ item }) => (
                                <TouchableOpacity 
                                    style={styles.countryItem}
                                    onPress={() => {
                                        setSelectedCountry(item);
                                        setShowCountryPicker(false);
                                        setSearchQuery('');
                                    }}
                                >
                                    <Text style={styles.countryFlag}>{item.flag}</Text>
                                    <Text style={styles.countryName}>{item.name}</Text>
                                    <Text style={styles.dialCodeValue}>{item.dial_code}</Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </View>
            </Modal>
        </ScrollView>

    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000000',
    },
    premiumHeader: {
        paddingTop: 60,
        paddingBottom: 40,
        paddingHorizontal: 25,
        borderBottomLeftRadius: 35,
        borderBottomRightRadius: 35,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 30,
    },
    headerTitle: {
        color: '#FFF',
        fontSize: 24,
        fontWeight: '900',
        letterSpacing: 2,
    },
    profileMain: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatarContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2.5,
        borderColor: Colors.primary,
        overflow: 'hidden',
    },
    avatar: {
        width: '100%',
        height: '100%',
    },
    editAvatarBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: Colors.primary,
        width: 24,
        height: 24,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#0F172A',
    },
    nameSection: {
        flex: 1,
    },
    userNameText: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    clanTagRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(0, 194, 255, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        alignSelf: 'flex-start',
    },
    clanTagText: {
        color: Colors.primary,
        fontSize: 9,
        fontWeight: 'bold',
    },
    adminEntryBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        padding: 20,
        marginTop: -30,
    },
    statsContainer: {
        flexDirection: 'row',
        backgroundColor: '#1E293B',
        borderRadius: 20,
        padding: 20,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    statBox: {
        flex: 1,
        alignItems: 'center',
    },
    statValue: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        marginBottom: 2,
    },
    statLabel: {
        color: '#64748B',
        fontSize: 9,
        fontWeight: 'bold',
    },
    premiumCard: {
        backgroundColor: '#1E293B',
        borderRadius: 20,
        padding: 20,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    cardHeader: {
        color: '#FFF',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1,
        marginBottom: 15,
        opacity: 0.4,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    infoLabel: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '900',
        marginBottom: 2,
        letterSpacing: 0.5,
    },
    infoIconWrapper: {
        marginRight: 15,
    },
    infoIconCircle: {
        width: 38,
        height: 38,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    infoValue: {
        color: '#FFF',
        fontSize: 15,
        fontWeight: '600',
    },
    infoSubtext: {
        color: '#64748B',
        fontSize: 9,
        marginTop: 4,
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.05)',
        marginVertical: 15,
    },
    premiumInput: {
        color: Colors.primary,
        fontSize: 15,
        fontWeight: 'bold',
        padding: 0,
    },
    editButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    adminBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(0, 194, 255, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(0, 194, 255, 0.2)',
    },
    adminBadgeText: {
        color: '#00C2FF',
        fontSize: 9,
        fontWeight: 'bold',
    },
    messageRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    messageRowLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    messageRowText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    messageRowRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    supportRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 15,
        borderColor: 'rgba(34, 197, 94, 0.2)',
        borderWidth: 1,
    },
    whatsappIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#22C55E',
        justifyContent: 'center',
        alignItems: 'center',
    },

    badge: {
        backgroundColor: Colors.error,
        borderRadius: 8,
        minWidth: 18,
        height: 18,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
    },
    badgeText: {
        color: '#FFF',
        fontSize: 9,
        fontWeight: 'bold',
    },
    notificationsContainer: {
        marginBottom: 15,
    },
    notificationCard: {
        backgroundColor: '#1E293B',
        borderRadius: 15,
        padding: 15,
        marginBottom: 10,
        flexDirection: 'row',
        gap: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    notifIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0, 194, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    notifContent: {
        flex: 1,
    },
    notifHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    notifTitle: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 14,
    },
    notifMessage: {
        color: '#64748B',
        fontSize: 12,
        lineHeight: 16,
        marginBottom: 8,
    },
    notifImage: {
        width: '100%',
        height: 140,
        borderRadius: 12,
        marginBottom: 10,
        backgroundColor: '#161B22',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    notifActions: {
        flexDirection: 'row',
        gap: 8,
    },
    joinBtn: {
        backgroundColor: Colors.primary,
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 8,
    },
    joinBtnText: {
        color: '#000',
        fontWeight: 'bold',
        fontSize: 11,
    },
    rejectBtn: {
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 8,
    },
    rejectBtnText: {
        color: '#EF4444',
        fontSize: 11,
    },
    emptyText: {
        color: '#64748B',
        textAlign: 'center',
        padding: 20,
        fontStyle: 'italic',
        fontSize: 12,
    },
    accountSection: {
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 30,
        gap: 10,
    },
    smallSignOut: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 25,
        borderRadius: 15,
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(239, 68, 68, 0.2)',
    },
    signOutText: {
        color: '#EF4444',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1,
    },
    versionText: {
        color: '#334155',
        fontSize: 10,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#1E293B',
        width: '100%',
        maxWidth: 400,
        borderRadius: 24,
        padding: 25,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 15,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20,
    },
    modalTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: 'bold',
    },
    modalLabel: {
        color: '#94A3B8',
        fontSize: 13,
        marginBottom: 10,
        fontWeight: '600',
    },
    modalInput: {
        backgroundColor: '#0F172A',
        color: Colors.primary,
        padding: 15,
        borderRadius: 12,
        fontSize: 16,
        fontWeight: 'bold',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    modalSubtext: {
        color: '#64748B',
        fontSize: 11,
        marginTop: 8,
        fontStyle: 'italic',
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 30,
    },
    modalCancelBtn: {
        flex: 1,
        padding: 15,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.03)',
        alignItems: 'center',
    },
    modalCancelText: {
        color: '#94A3B8',
        fontSize: 14,
        fontWeight: '600',
    },
    modalSaveBtn: {
        flex: 1,
        padding: 15,
        borderRadius: 12,
        backgroundColor: Colors.primary,
        alignItems: 'center',
    },
    modalSaveText: {
        color: '#000',
        fontSize: 14,
        fontWeight: 'bold',
    },
    // New styles for WhatsApp edit
    whatsappEditContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 5,
    },
    countryEditBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1E293B',
        borderRadius: 8,
        paddingHorizontal: 10,
        height: 48,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        gap: 6,
    },
    countryFlagText: {
        fontSize: 18,
    },
    dialCodeText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: '600',
    },
    phoneEditInput: {
        flex: 1,
        height: 48,
        backgroundColor: '#1E293B',
        borderRadius: 8,
        color: '#FFF',
        paddingHorizontal: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        fontSize: 16,
    },
    countryPickerOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.9)',
        justifyContent: 'flex-end',
    },
    countryPickerContent: {
        backgroundColor: '#0F172A',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        height: '80%',
        padding: 24,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        paddingHorizontal: 16,
        height: 50,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    searchInput: {
        flex: 1,
        color: '#FFF',
        marginLeft: 10,
        fontSize: 16,
    },
    countryItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 18,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
        gap: 15,
    },
    countryFlag: {
        fontSize: 24,
    },
    countryName: {
        flex: 1,
        color: '#FFF',
        fontSize: 16,
        fontWeight: '500',
    },
    dialCodeValue: {
        color: Colors.primary,
        fontSize: 15,
        fontWeight: 'bold',
    },
    // Status Modal Styles
    statusOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 30,
    },
    statusContent: {
        backgroundColor: '#1E293B',
        width: '100%',
        maxWidth: 320,
        borderRadius: 30,
        padding: 30,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    statusIconWrapper: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    statusTitle: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: '900',
        letterSpacing: 2,
        marginBottom: 10,
    },
    statusMessage: {
        color: '#94A3B8',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 30,
    },
    statusButton: {
        width: '100%',
        paddingVertical: 15,
        borderRadius: 15,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 5,
    },
    statusButtonText: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
});

