import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    ActivityIndicator,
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
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function CreateFastTournamentScreen() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState('ÖZEL FAST');
    const [password, setPassword] = useState('');
    const [image, setImage] = useState<string | null>(null);
    const [imageBase64, setImageBase64] = useState<string | null>(null);
    const [selectedCount, setSelectedCount] = useState(16);

    const participantOptions = [2, 4, 8, 16, 32, 64, 128, 256];

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled && result.assets[0].base64) {
            setImage(result.assets[0].uri);
            setImageBase64(result.assets[0].base64);
        }
    };

    const handleCreate = async () => {
        if (!password || password.length < 1) {
            Alert.alert("Hata", "Lütfen bir şifre belirleyin.");
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Giriş yapmalısınız.");

            // 1. Upload Logo if selected
            let logoUrl = null;
            if (imageBase64) {
                const fileName = `fast_logo_${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(fileName, decode(imageBase64), {
                        contentType: 'image/jpeg',
                    });

                if (uploadError) throw uploadError;

                const { data: { publicUrl } } = supabase.storage
                    .from('avatars')
                    .getPublicUrl(fileName);

                logoUrl = publicUrl;
            }

            // 2. Create Tournament
            const { error } = await supabase.from('tournaments').insert([
                {
                    name: name.trim() || 'ÖZEL FAST',
                    status: 'entry',
                    max_participants: selectedCount,
                    is_clan: false,
                    type: 'knockout',
                    pin_code: password,
                    logo_url: logoUrl,
                    created_by: user.id,
                    is_private: true,
                    stage_duration: 45
                }
            ]);

            if (error) throw error;

            Alert.alert("Başarılı", "Özel Fast turnuvası kuruldu! 🚀");
            router.replace('/(tabs)/tournament');
        } catch (error: any) {
            console.error("Create fast tournament error:", error);
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={[Colors.background, '#0f172a']}
                style={StyleSheet.absoluteFill}
            />
            
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>ÖZEL FAST KUR</Text>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    {/* Profil Fotoğrafı Bölümü */}
                    <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                        <View style={styles.imageWrapper}>
                            {image ? (
                                <Image source={{ uri: image }} style={styles.imagePreview} />
                            ) : (
                                <View style={styles.imagePlaceholder}>
                                    <Ionicons name="trophy" size={50} color={Colors.primary} />
                                    <Text style={styles.imageText}>Logo Ekle</Text>
                                </View>
                            )}
                            <View style={styles.addBadge}>
                                <Ionicons name="add" size={20} color="#000" />
                            </View>
                        </View>
                    </TouchableOpacity>

                    {/* Form Alanları */}
                    <View style={styles.formSection}>
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>TURNUVA ADI</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Örn: ÖZEL FAST"
                                placeholderTextColor="#475569"
                                value={name}
                                onChangeText={setName}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>GİRİŞ ŞİFRESİ</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="4 haneli şifre"
                                placeholderTextColor="#475569"
                                value={password}
                                onChangeText={setPassword}
                                keyboardType="numeric"
                                maxLength={8}
                            />
                        </View>

                        <Text style={[styles.label, { marginBottom: 15 }]}>KATILIMCI SAYISI</Text>
                        <View style={styles.countGrid}>
                            {participantOptions.map((count) => (
                                <TouchableOpacity
                                    key={count}
                                    style={[
                                        styles.countBtn,
                                        selectedCount === count && styles.countBtnActive
                                    ]}
                                    onPress={() => setSelectedCount(count)}
                                >
                                    <Text style={[
                                        styles.countBtnText,
                                        selectedCount === count && styles.countBtnTextActive
                                    ]}>{count}</Text>
                                    <Text style={[
                                        styles.countBtnSub,
                                        selectedCount === count && styles.countBtnSubActive
                                    ]}>KİŞİ</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <TouchableOpacity
                        style={[styles.createBtn, loading && styles.disabledBtn]}
                        onPress={handleCreate}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <LinearGradient
                                colors={[Colors.primary, '#06b6d4']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.gradientBtn}
                            >
                                <Text style={styles.createBtnText}>TURNUVAYI BAŞLAT</Text>
                                <Ionicons name="flash" size={20} color="#000" />
                            </LinearGradient>
                        )}
                    </TouchableOpacity>

                    <View style={{ height: 40 }} />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)'
    },
    headerTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 2
    },
    content: {
        paddingHorizontal: 24,
        paddingTop: 10,
    },
    imagePicker: {
        alignItems: 'center',
        marginVertical: 25,
    },
    imageWrapper: {
        width: 140,
        height: 140,
        borderRadius: 70,
        position: 'relative',
    },
    imagePreview: {
        width: 140,
        height: 140,
        borderRadius: 70,
        borderWidth: 3,
        borderColor: Colors.primary,
    },
    imagePlaceholder: {
        width: 140,
        height: 140,
        borderRadius: 70,
        backgroundColor: 'rgba(255,255,255,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.1)',
        borderStyle: 'dashed'
    },
    imageText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
        marginTop: 8
    },
    addBadge: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        backgroundColor: Colors.primary,
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: '#0f172a'
    },
    formSection: {
        width: '100%',
    },
    inputGroup: {
        marginBottom: 20,
    },
    label: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: 'bold',
        marginBottom: 10,
        letterSpacing: 1.5,
        paddingLeft: 4
    },
    input: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        color: '#FFF',
        padding: 16,
        borderRadius: 16,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        fontWeight: '700'
    },
    countGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        justifyContent: 'flex-start',
        marginBottom: 30
    },
    countBtn: {
        width: '22.5%',
        aspectRatio: 1,
        backgroundColor: 'rgba(255,255,255,0.03)',
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)'
    },
    countBtnActive: {
        backgroundColor: 'rgba(0, 242, 255, 0.12)',
        borderColor: Colors.primary,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5
    },
    countBtnText: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: '900'
    },
    countBtnTextActive: {
        color: Colors.primary
    },
    countBtnSub: {
        color: '#64748B',
        fontSize: 8,
        fontWeight: 'bold',
        marginTop: 2
    },
    countBtnSubActive: {
        color: Colors.primary
    },
    createBtn: {
        marginTop: 10,
        borderRadius: 18,
        overflow: 'hidden',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 10
    },
    gradientBtn: {
        paddingVertical: 18,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10
    },
    createBtnText: {
        color: '#000',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1
    },
    disabledBtn: {
        opacity: 0.5
    }
});
