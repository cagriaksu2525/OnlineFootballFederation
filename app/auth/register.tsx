import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Modal,
    FlatList,
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';
import { countries, Country } from '../../utils/countries';

export default function RegisterScreen() {
    const router = useRouter();
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [whatsapp, setWhatsapp] = useState('');
    const [loading, setLoading] = useState(false);
    const [showCountryPicker, setShowCountryPicker] = useState(false);
    const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]); // Default to Turkey
    const [searchQuery, setSearchQuery] = useState('');
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusType, setStatusType] = useState<'success' | 'error'>('success');
    const [statusMsg, setStatusMsg] = useState('');

    const showStatus = (type: 'success' | 'error', msg: string, onDone?: () => void) => {
        setStatusType(type);
        setStatusMsg(msg);
        setShowStatusModal(true);
        if (onDone) {
            // Store callback if needed or just handle it in the button
        }
    };

    const filteredCountries = countries.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        c.dial_code.includes(searchQuery)
    );

    const handleRegister = async () => {
        if (!email || !password || !fullName || !whatsapp) {
            showStatus('error', 'Lütfen tüm alanları doldurun (Ad Soyad, E-posta, Şifre ve WhatsApp).');
            return;
        }

        if (whatsapp.length < 7) {
            showStatus('error', 'Lütfen geçerli bir WhatsApp numarası girin.');
            return;
        }

        setLoading(true);

        try {
            // 1. Cihaz ID Al (Gerçekten benzersiz bir kimlik kullanıyoruz)
            let deviceId = 'unknown_device';
            try {
                // Önceden üretilmiş ve saklanmış bir kalıcı ID var mı bak (En güvenli yol)
                let storedId = await SecureStore.getItemAsync('unique_installation_id');
                
                if (storedId) {
                    deviceId = storedId;
                } else {
                    // İlk defa kaydediliyor, donanım ID'sini al ve kalıcı hale getir
                    let hardwareId = '';
                    if (Platform.OS === 'android') {
                        hardwareId = Application.getAndroidId() || '';
                    } else if (Platform.OS === 'ios') {
                        hardwareId = await Application.getIosIdForVendorAsync() || '';
                    } else if (Platform.OS === 'web') {
                        hardwareId = 'safari-web'; // Web has no native hardware ID, we rely on the UUID generated below
                    }
                    
                    // HER ZAMAN benzersiz bir ID üret (Donanım ID'sini de opsiyonel prefix olarak ekliyoruz)
                    const randomSuffix = Math.random().toString(36).substr(2, 9);
                    const timestamp = Date.now().toString(36);
                    deviceId = `ID-${hardwareId ? hardwareId + '-' : ''}${timestamp}-${randomSuffix}`;
                    
                    // Üretilen bu benzersiz ID'yi cihaza güvenli bir şekilde kaydet
                    await SecureStore.setItemAsync('unique_installation_id', deviceId);
                }
            } catch (deviceError) {
                console.error("Device ID error:", deviceError);
                // Fallback olarak sadece model ismine düşmüyoruz, rastgelelik ekliyoruz
                deviceId = `ERR-${Device.modelName || 'unknown'}-${Math.random().toString(36).substr(2, 5)}`;
            }
            
            // 2. Cihaz ID Kontrolü (Aynı cihazla daha önce kayıt olunmuş mu?)
            const { data: existingDevice, error: checkError } = await supabase
                .from('profiles')
                .select('id')
                .eq('device_id', deviceId)
                .maybeSingle();

            if (checkError) throw checkError;

            if (existingDevice) {
                showStatus('error', 'Bu cihazdan daha önce bir hesap oluşturulmuş. Her cihazdan sadece bir hesaba izin verilmektedir.');
                setLoading(false);
                return;
            }

            // 3. Auth Kaydı
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: fullName,
                        phone_number: `${selectedCountry.dial_code.replace('+', '')}${whatsapp.replace(/\D/g, '')}`,
                    },
                },
            });

            if (error) throw error;

            // 4. Profil Güncelleme (device_id ekleyerek)
            // Not: supabase auth triggger'ları profili otomatik oluşturuyor olabilir, 
            // bu yüzden hem data metadata'sına ekleyip hem de sonrasında profil güncellemesi yapmak en garanti yol.
            if (data?.user) {
                const fullPhone = `${selectedCountry.dial_code.replace('+', '')}${whatsapp.replace(/\D/g, '')}`;
                const { error: profileError } = await supabase
                    .from('profiles')
                    .update({ 
                        device_id: deviceId,
                        phone_number: fullPhone,
                        whatsapp_enabled: true
                    })
                    .eq('id', data.user.id);
                
                if (profileError) console.error("Profile update error:", profileError);
            }

            showStatus('success', 'Hesabınız oluşturuldu. Giriş yapabilirsiniz.');
            // We'll navigate after they close the status modal if it's success
        } catch (error: any) {
            showStatus('error', error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.scrollContainer}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => router.back()}
                    >
                        <Ionicons name="chevron-back" size={28} color={Colors.primary} />
                    </TouchableOpacity>

                    <View style={styles.header}>
                        <Text style={styles.title}>KAYIT OL</Text>
                        <Text style={styles.subtitle}>FEDERASYONA KATILIN</Text>
                    </View>

                    <View style={styles.formContainer}>
                        <View style={styles.inputWrapper}>
                            <Text style={styles.label}>AD SOYAD</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="person-outline" size={20} color={Colors.primary} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="John Doe"
                                    placeholderTextColor="#4B5563"
                                    value={fullName}
                                    onChangeText={setFullName}
                                />
                            </View>
                        </View>

                        <View style={styles.inputWrapper}>
                            <Text style={styles.label}>E-POSTA ADRESİ</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="mail-outline" size={20} color={Colors.primary} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="example@mail.com"
                                    placeholderTextColor="#4B5563"
                                    value={email}
                                    onChangeText={setEmail}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                />
                            </View>
                        </View>

                        <View style={styles.inputWrapper}>
                            <Text style={styles.label}>WHATSAPP NUMARASI</Text>
                            <View style={styles.whatsappContainer}>
                                <TouchableOpacity 
                                    style={styles.countryPickerButton}
                                    onPress={() => setShowCountryPicker(true)}
                                >
                                    <Text style={styles.flagText}>{selectedCountry.flag}</Text>
                                    <Text style={styles.dialCodeText}>{selectedCountry.dial_code}</Text>
                                    <Ionicons name="chevron-down" size={14} color={Colors.textSecondary} />
                                </TouchableOpacity>
                                <View style={styles.phoneInputWrapper}>
                                    <TextInput
                                        style={styles.phoneInput}
                                        placeholder="530XXXXXXX"
                                        placeholderTextColor="#4B5563"
                                        value={whatsapp}
                                        onChangeText={setWhatsapp}
                                        keyboardType="phone-pad"
                                    />
                                </View>
                            </View>
                            <Text style={styles.helperText}>* Maçlarda rakipleriniz size buradan ulaşır.</Text>
                        </View>

                        <View style={styles.inputWrapper}>
                            <Text style={styles.label}>ŞİFRE</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="lock-closed-outline" size={20} color={Colors.primary} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="••••••••"
                                    placeholderTextColor="#4B5563"
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry
                                />
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.button, loading && { opacity: 0.7 }]}
                            onPress={handleRegister}
                            disabled={loading}
                        >
                            <Text style={styles.buttonText}>
                                {loading ? 'HESAP OLUŞTURULUYOR...' : 'HESAP OLUŞTUR'}
                            </Text>
                        </TouchableOpacity>

                        <View style={styles.footer}>
                            <Text style={styles.footerText}>Zaten hesabınız var mı? </Text>
                            <TouchableOpacity onPress={() => router.push('/auth/login')}>
                                <Text style={styles.footerLink}>GİRİŞ YAP</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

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
                            onPress={() => {
                                setShowStatusModal(false);
                                if (statusType === 'success' && statusMsg.includes('Hesabınız oluşturuldu')) {
                                    router.replace('/auth/login');
                                }
                            }}
                        >
                            <Text style={styles.statusButtonText}>TAMAM</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={showCountryPicker}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowCountryPicker(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Ülke Seçin</Text>
                            <TouchableOpacity onPress={() => setShowCountryPicker(false)}>
                                <Ionicons name="close" size={24} color={Colors.text} />
                            </TouchableOpacity>
                        </View>
                        
                        <View style={styles.searchContainer}>
                            <Ionicons name="search" size={20} color={Colors.textSecondary} />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Ülke veya kod ara..."
                                placeholderTextColor="#64748B"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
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
                                    <Text style={styles.countryDialCode}>{item.dial_code}</Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    scrollContainer: {
        flexGrow: 1,
        padding: 20,
        paddingTop: 40,
    },
    backButton: {
        marginBottom: 20,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    title: {
        fontSize: 28,
        fontWeight: '900',
        color: Colors.text,
        letterSpacing: 2,
    },
    subtitle: {
        fontSize: 14,
        color: Colors.primary,
        letterSpacing: 1,
        marginTop: 5,
        fontWeight: '600',
    },
    formContainer: {
        backgroundColor: Colors.surface,
        padding: 24,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    inputWrapper: {
        marginBottom: 20,
    },
    label: {
        fontSize: 12,
        color: Colors.textSecondary,
        marginBottom: 8,
        fontWeight: '700',
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: 16,
        height: 56,
    },
    input: {
        flex: 1,
        color: Colors.text,
        marginLeft: 12,
        fontSize: 16,
    },
    button: {
        backgroundColor: Colors.primary,
        height: 56,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: Colors.background,
        fontSize: 18,
        fontWeight: '900',
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 24,
    },
    footerText: {
        color: Colors.textSecondary,
        fontSize: 14,
    },
    footerLink: {
        color: Colors.primary,
        fontSize: 14,
        fontWeight: 'bold',
        textDecorationLine: 'underline',
    },
    whatsappContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    countryPickerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: 12,
        height: 56,
        gap: 6,
    },
    flagText: {
        fontSize: 20,
    },
    dialCodeText: {
        color: Colors.text,
        fontSize: 14,
        fontWeight: 'bold',
    },
    phoneInputWrapper: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: 16,
        height: 56,
    },
    phoneInput: {
        flex: 1,
        color: Colors.text,
        fontSize: 16,
    },
    helperText: {
        fontSize: 11,
        color: Colors.textSecondary,
        marginTop: 6,
        fontStyle: 'italic',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.8)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: Colors.background,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        height: '80%',
        padding: 24,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: Colors.text,
        letterSpacing: 1,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: 16,
        height: 50,
        marginBottom: 20,
    },
    searchInput: {
        flex: 1,
        color: Colors.text,
        marginLeft: 10,
        fontSize: 14,
    },
    countryItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
        gap: 15,
    },
    countryFlag: {
        fontSize: 24,
    },
    countryName: {
        flex: 1,
        color: Colors.text,
        fontSize: 16,
        fontWeight: '600',
    },
    countryDialCode: {
        color: Colors.primary,
        fontSize: 14,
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
