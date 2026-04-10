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
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function ForgotPasswordScreen() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);

    const handleResetPassword = async () => {
        if (!email) {
            Alert.alert('Eksik Bilgi', 'Lütfen e-posta adresinizi girin.');
            return;
        }

        setLoading(true);
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: 'onlinefootballfederation://reset-password',
            });

            if (error) {
                console.error('Password reset error:', error);
                Alert.alert('Hata', error.message || 'Şifre sıfırlama bağlantısı gönderilemedi.');
            } else {
                Alert.alert(
                    'Bağlantı Gönderildi',
                    'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi. Lütfen gelen kutunuzu (ve spam klasörünü) kontrol edin.',
                    [{ text: 'Tamam', onPress: () => router.push('/auth/login') }]
                );
            }
        } catch (err: any) {
            console.error('Unexpected error:', err);
            Alert.alert('Beklenmedik Hata', err.message || 'Bir şeyler ters gitti.');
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
                        <Ionicons name="arrow-back" size={24} color={Colors.text} />
                    </TouchableOpacity>

                    <View style={styles.header}>
                        <View style={styles.logoContainer}>
                            <Ionicons name="lock-open" size={50} color={Colors.primary} />
                        </View>
                        <Text style={styles.title}>ŞİFRE SIFIRLAMA</Text>
                        <Text style={styles.subtitle}>GÜVENLİK ERİŞİMİ</Text>
                    </View>

                    <View style={styles.formContainer}>
                        <Text style={styles.descriptionText}>
                            Sisteme kayıtlı e-posta adresinizi girin. Şifrenizi sıfırlamanız için size güvenli bir bağlantı göndereceğiz.
                        </Text>

                        <View style={styles.inputWrapper}>
                            <Text style={styles.label}>ERİŞİM KİMLİĞİ (E-POSTA)</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="mail-outline" size={20} color={Colors.primary} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="agent@federation.com"
                                    placeholderTextColor="#4B5563"
                                    value={email}
                                    onChangeText={setEmail}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                />
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.button, loading && { opacity: 0.7 }]}
                            onPress={handleResetPassword}
                            disabled={loading}
                        >
                            <Text style={styles.buttonText}>
                                {loading ? 'GÖNDERİLİYOR...' : 'SIFIRLAMA BAĞLANTISI GÖNDER'}
                            </Text>
                        </TouchableOpacity>

                        <View style={styles.footer}>
                            <Text style={styles.footerText}>Şifrenizi hatırladınız mı? </Text>
                            <TouchableOpacity onPress={() => router.push('/auth/login')}>
                                <Text style={styles.footerLink}>GİRİŞ YAP</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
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
        justifyContent: 'center',
        padding: 20,
    },
    backButton: {
        position: 'absolute',
        top: 20,
        left: 20,
        zIndex: 10,
        padding: 10,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 20,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
        marginTop: 40,
    },
    logoContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 2,
        borderColor: Colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
        backgroundColor: 'rgba(0, 242, 255, 0.05)',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 5,
    },
    title: {
        fontSize: 28,
        fontWeight: '900',
        color: Colors.text,
        letterSpacing: 2,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 12,
        color: Colors.primary,
        letterSpacing: 2,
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
    descriptionText: {
        color: Colors.textSecondary,
        fontSize: 13,
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 20,
    },
    inputWrapper: {
        marginBottom: 20,
    },
    label: {
        fontSize: 12,
        color: Colors.textSecondary,
        marginBottom: 8,
        fontWeight: '700',
        letterSpacing: 1,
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
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 4,
    },
    buttonText: {
        color: Colors.background,
        fontSize: 15,
        fontWeight: '900',
        letterSpacing: 1,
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
});
