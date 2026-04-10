import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { countries, Country } from '../../utils/countries';
import { Modal, FlatList } from 'react-native';

export default function LoginScreen() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    
    // Web & WhatsApp Login States
    const [loginMode, setLoginMode] = useState<'email' | 'whatsapp'>('email');
    const [whatsapp, setWhatsapp] = useState('');
    const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]);
    const [otp, setOtp] = useState('');
    const [step, setStep] = useState<'phone' | 'verify'>('phone');
    const [showCountryPicker, setShowCountryPicker] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const handleLogin = async () => {
        if (!email || !password) {
            Alert.alert('Eksik Bilgi', 'Lütfen e-posta ve şifrenizi girin.');
            return;
        }

        setLoading(true);
        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                console.error('Login error detail:', error);
                let msg = error.message;

                if (msg === 'Invalid login credentials') {
                    msg = 'E-posta veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.';
                } else if (msg === 'Email not confirmed') {
                    msg = 'E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzu (ve spam klasörünü) kontrol edin.';
                } else if (msg.includes('Network request failed')) {
                    msg = 'Ağ bağlantısı başarısız. İnternet bağlantınızı veya Supabase bağlantısını kontrol edin.';
                }

                Alert.alert('Sistem Giriş Hatası', msg);
                setLoading(false);
                return;
            }

            if (data.session) {
                router.replace('/');
            } else {
                Alert.alert('Hata', 'Oturum açılamadı. Lütfen tekrar deneyin.');
            }
        } catch (err: any) {
            console.error('Unexpected login error:', err);
            Alert.alert('Beklenmedik Hata', err.message || 'Bir şeyler ters gitti.');
        } finally {
            setLoading(false);
        }
    };

    const handleWhatsAppSignIn = async () => {
        if (!whatsapp) {
            Alert.alert('Hata', 'Lütfen WhatsApp numaranızı girin.');
            return;
        }

        setLoading(true);
        const fullPhone = `${selectedCountry.dial_code.replace('+', '')}${whatsapp.replace(/\D/g, '')}`;
        
        try {
            const { error } = await supabase.auth.signInWithOtp({
                phone: `+${fullPhone}`,
            });

            if (error) throw error;

            setStep('verify');
            Alert.alert('Kod Gönderildi', 'WhatsApp numaranıza gelen 6 haneli kodu girin.');
        } catch (err: any) {
            Alert.alert('Hata', err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async () => {
        if (otp.length < 6) {
            Alert.alert('Hata', 'Geçerli bir kod girin.');
            return;
        }

        setLoading(true);
        const fullPhone = `${selectedCountry.dial_code.replace('+', '')}${whatsapp.replace(/\D/g, '')}`;

        try {
            const { data, error } = await supabase.auth.verifyOtp({
                phone: `+${fullPhone}`,
                token: otp,
                type: 'sms', // Supabase treats phone OTP as sms type usually
            });

            if (error) throw error;

            if (data.session) {
                router.replace('/');
            }
        } catch (err: any) {
            Alert.alert('Hata', 'Kod hatalı veya süresi geçmiş.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <LinearGradient
                colors={['#0A0E14', '#161B22', '#0A0E14']}
                style={StyleSheet.absoluteFill}
            />
            
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
                    <View style={styles.header}>
                        <View style={styles.logoWrapper}>
                            <View style={styles.logoGlow} />
                            <View style={styles.logoContainer}>
                                <Image 
                                    source={require('../../assets/images/icon.png')} 
                                    style={styles.logoImage}
                                    resizeMode="contain"
                                />
                            </View>
                        </View>
                        <Text style={styles.title}>ONLINE FOOTBALL</Text>
                        <Text style={styles.subtitle}>FEDERATION</Text>
                    </View>

                    <BlurView intensity={Platform.OS === 'ios' ? 20 : 100} tint="dark" style={styles.formBlur}>
                        <View style={styles.formContainer}>
                            {/* Login Mode Toggle */}
                            <View style={styles.modeToggle}>
                                <TouchableOpacity 
                                    style={[styles.modeButton, loginMode === 'email' && styles.activeMode]}
                                    onPress={() => { setLoginMode('email'); setStep('phone'); }}
                                >
                                    <Text style={[styles.modeText, loginMode === 'email' && styles.activeModeText]}>E-POSTA</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={[styles.modeButton, loginMode === 'whatsapp' && styles.activeMode]}
                                    onPress={() => setLoginMode('whatsapp')}
                                >
                                    <Text style={[styles.modeText, loginMode === 'whatsapp' && styles.activeModeText]}>WHATSAPP</Text>
                                </TouchableOpacity>
                            </View>

                            {loginMode === 'email' ? (
                                <>
                                    <View style={styles.inputWrapper}>
                                        <Text style={styles.label}>ERİŞİM KİMLİĞİ (E-POSTA)</Text>
                                        <View style={styles.inputContainer}>
                                            <Ionicons name="mail-outline" size={20} color={Colors.primary} />
                                            <TextInput
                                                style={styles.input}
                                                placeholder="agent@federation.com"
                                                placeholderTextColor="rgba(255,255,255,0.3)"
                                                value={email}
                                                onChangeText={setEmail}
                                                autoCapitalize="none"
                                                keyboardType="email-address"
                                            />
                                        </View>
                                    </View>

                                    <View style={styles.inputWrapper}>
                                        <Text style={styles.label}>GÜVENLİK ANAHTARI (ŞİFRE)</Text>
                                        <View style={styles.inputContainer}>
                                            <Ionicons name="lock-closed-outline" size={20} color={Colors.primary} />
                                            <TextInput
                                                style={styles.input}
                                                placeholder="••••••••"
                                                placeholderTextColor="rgba(255,255,255,0.3)"
                                                value={password}
                                                onChangeText={setPassword}
                                                secureTextEntry={!showPassword}
                                            />
                                            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                                                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="rgba(255,255,255,0.5)" />
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    <TouchableOpacity
                                        style={[styles.button, loading && { opacity: 0.7 }]}
                                        onPress={handleLogin}
                                        disabled={loading}
                                    >
                                        <LinearGradient
                                            colors={[Colors.primary, '#009DE0']}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={styles.buttonGradient}
                                        >
                                            <Text style={styles.buttonText}>
                                                {loading ? 'SİSTEME BAĞLANILIYOR...' : 'SİSTEME BAĞLAN'}
                                            </Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                </>
                            ) : (
                                <>
                                    {step === 'phone' ? (
                                        <View style={styles.inputWrapper}>
                                            <Text style={styles.label}>WHATSAPP NUMARASI</Text>
                                            <View style={styles.whatsappContainer}>
                                                <TouchableOpacity 
                                                    style={styles.countryPickerButton}
                                                    onPress={() => setShowCountryPicker(true)}
                                                >
                                                    <Text style={styles.flagText}>{selectedCountry.flag}</Text>
                                                    <Text style={styles.dialCodeText}>{selectedCountry.dial_code}</Text>
                                                    <Ionicons name="chevron-down" size={14} color="rgba(255,255,255,0.4)" />
                                                </TouchableOpacity>
                                                <View style={styles.phoneInputWrapper}>
                                                    <TextInput
                                                        style={styles.phoneInput}
                                                        placeholder="530XXXXXXX"
                                                        placeholderTextColor="rgba(255,255,255,0.3)"
                                                        value={whatsapp}
                                                        onChangeText={setWhatsapp}
                                                        keyboardType="phone-pad"
                                                    />
                                                </View>
                                            </View>
                                            <TouchableOpacity
                                                style={[styles.button, { marginTop: 25 }, loading && { opacity: 0.7 }]}
                                                onPress={handleWhatsAppSignIn}
                                                disabled={loading}
                                            >
                                                <LinearGradient
                                                    colors={[Colors.primary, '#009DE0']}
                                                    start={{ x: 0, y: 0 }}
                                                    end={{ x: 1, y: 0 }}
                                                    style={styles.buttonGradient}
                                                >
                                                    <Text style={styles.buttonText}>
                                                        {loading ? 'GÖNDERİLİYOR...' : 'KOD GÖNDER'}
                                                    </Text>
                                                </LinearGradient>
                                            </TouchableOpacity>
                                        </View>
                                    ) : (
                                        <View style={styles.inputWrapper}>
                                            <Text style={styles.label}>DOĞRULAMA KODU</Text>
                                            <View style={styles.inputContainer}>
                                                <Ionicons name="keypad-outline" size={20} color={Colors.primary} />
                                                <TextInput
                                                    style={styles.input}
                                                    placeholder="XXXXXX"
                                                    placeholderTextColor="rgba(255,255,255,0.3)"
                                                    value={otp}
                                                    onChangeText={setOtp}
                                                    keyboardType="number-pad"
                                                    maxLength={6}
                                                />
                                            </View>
                                            <TouchableOpacity
                                                style={[styles.button, { marginTop: 25 }, loading && { opacity: 0.7 }]}
                                                onPress={handleVerifyOtp}
                                                disabled={loading}
                                            >
                                                <LinearGradient
                                                    colors={[Colors.primary, '#009DE0']}
                                                    start={{ x: 0, y: 0 }}
                                                    end={{ x: 1, y: 0 }}
                                                    style={styles.buttonGradient}
                                                >
                                                    <Text style={styles.buttonText}>
                                                        {loading ? 'DOĞRULANIYOR...' : 'GİRİŞ YAP'}
                                                    </Text>
                                                </LinearGradient>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => setStep('phone')} style={{ marginTop: 15, alignSelf: 'center' }}>
                                                <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>Numarayı Değiştir</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </>
                            )}

                            <TouchableOpacity 
                                onPress={() => router.push('/auth/forgot-password')} 
                                style={{ alignSelf: 'center', marginTop: 15 }}
                            >
                                <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: '700', opacity: 0.8 }}>
                                    Şifremi Unuttum?
                                </Text>
                            </TouchableOpacity>

                            <View style={styles.footer}>
                                <Text style={styles.footerText}>Yetkiniz yok mu? </Text>
                                <TouchableOpacity onPress={() => router.push('/auth/register')}>
                                    <Text style={styles.footerLink}>KAYIT OL</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </BlurView>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* Country Picker Modal */}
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
                                <Ionicons name="close" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                        
                        <View style={styles.searchContainer}>
                            <Ionicons name="search" size={20} color="rgba(255,255,255,0.4)" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Ülke ara..."
                                placeholderTextColor="rgba(255,255,255,0.3)"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                autoFocus
                            />
                        </View>

                        <FlatList
                            data={countries.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.dial_code.includes(searchQuery))}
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
        backgroundColor: '#0A0E14',
    },
    scrollContainer: {
        flexGrow: 1,
        justifyContent: 'center',
        padding: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    logoWrapper: {
        width: 220,
        height: 220,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 10,
    },
    logoGlow: {
        position: 'absolute',
        width: 180,
        height: 180,
        borderRadius: 90,
        backgroundColor: Colors.primary,
        opacity: 0.15,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 80,
        elevation: 15,
    },
    logoContainer: {
        width: 200,
        height: 200,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 100,
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        borderWidth: 1.5,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    logoImage: {
        width: 190,
        height: 190,
        borderRadius: 95,
    },
    title: {
        fontSize: 28,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 3,
        textAlign: 'center',
        textShadowColor: 'rgba(0, 242, 255, 0.3)',
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 10,
    },
    subtitle: {
        fontSize: 12,
        color: Colors.primary,
        letterSpacing: 4,
        marginTop: 4,
        fontWeight: '700',
        opacity: 0.8,
    },
    formBlur: {
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    formContainer: {
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        padding: 24,
    },
    inputWrapper: {
        marginBottom: 20,
    },
    label: {
        fontSize: 10,
        color: 'rgba(255, 255, 255, 0.5)',
        marginBottom: 8,
        fontWeight: '800',
        letterSpacing: 1.5,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        paddingHorizontal: 16,
        height: 60,
    },
    input: {
        flex: 1,
        color: '#FFFFFF',
        marginLeft: 12,
        fontSize: 15,
        fontWeight: '500',
    },
    button: {
        height: 60,
        borderRadius: 16,
        marginTop: 10,
        overflow: 'hidden',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    buttonText: {
        color: '#0A0E14',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 2,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 24,
    },
    footerText: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 13,
    },
    footerLink: {
        color: Colors.primary,
        fontSize: 13,
        fontWeight: '800',
        textDecorationLine: 'underline',
    },
    modeToggle: {
        flexDirection: 'row',
        backgroundColor: 'rgba(0,0,0,0.4)',
        borderRadius: 14,
        padding: 4,
        marginBottom: 25,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    modeButton: {
        flex: 1,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 10,
    },
    activeMode: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    modeText: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1.2,
    },
    activeModeText: {
        color: Colors.primary,
    },
    whatsappContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    countryPickerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        paddingHorizontal: 12,
        height: 60,
        gap: 6,
    },
    flagText: {
        fontSize: 20,
    },
    dialCodeText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    phoneInputWrapper: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        paddingHorizontal: 16,
        height: 60,
    },
    phoneInput: {
        flex: 1,
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '500',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#0A0E14',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        height: '80%',
        padding: 24,
        borderTopWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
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
        color: '#FFFFFF',
        letterSpacing: 1,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 12,
        paddingHorizontal: 16,
        height: 50,
        marginBottom: 20,
    },
    searchInput: {
        flex: 1,
        color: '#FFFFFF',
        marginLeft: 10,
        fontSize: 14,
    },
    countryItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
        gap: 15,
    },
    countryFlag: {
        fontSize: 24,
    },
    countryName: {
        flex: 1,
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    countryDialCode: {
        color: Colors.primary,
        fontSize: 14,
        fontWeight: 'bold',
    },
});
