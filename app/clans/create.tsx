import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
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

export default function CreateClanScreen() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState('');
    const [image, setImage] = useState<string | null>(null);
    const [imageBase64, setImageBase64] = useState<string | null>(null);

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled && result.assets[0].base64) {
            setImage(result.assets[0].uri);
            setImageBase64(result.assets[0].base64);
        }
    };

    const handleCreate = async () => {
        if (!name.trim()) {
            Alert.alert("Hata", "Lütfen klan adı girin.");
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Giriş yapmalısınız.");

            // 1. Upload Logo if selected
            let logoUrl = null;
            if (imageBase64) {
                const fileName = `clan_${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage
                    .from('avatars') // Using avatars bucket for now as it has public read policies
                    .upload(fileName, decode(imageBase64), {
                        contentType: 'image/jpeg',
                    });

                if (uploadError) throw uploadError;

                const { data: { publicUrl } } = supabase.storage
                    .from('avatars')
                    .getPublicUrl(fileName);

                logoUrl = publicUrl;
            }

            // 2. Create Clan via RPC (Secure Method)
            const { data: newClanId, error: rpcError } = await supabase
                .rpc('create_new_clan', {
                    clan_name: name.trim(),
                    logo_url: logoUrl
                });

            if (rpcError) throw rpcError;

            Alert.alert("Başarılı", "Klan başarıyla kuruldu! 🛡️");
            router.replace('/(tabs)/clans');
        } catch (error: any) {
            console.error("Create clan error:", error);
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>KLAN OLUŞTUR</Text>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.content}>
                    <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                        {image ? (
                            <Image source={{ uri: image }} style={styles.imageConfig} />
                        ) : (
                            <View style={styles.imagePlaceholder}>
                                <Ionicons name="camera" size={40} color={Colors.primary} />
                                <Text style={styles.imageText}>Logo Seç</Text>
                            </View>
                        )}
                        <View style={styles.editBadge}>
                            <Ionicons name="pencil" size={14} color="#FFF" />
                        </View>
                    </TouchableOpacity>

                    <View style={styles.formGroup}>
                        <Text style={styles.label}>KLAN ADI</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Klan adını girin..."
                            placeholderTextColor="#64748B"
                            value={name}
                            onChangeText={setName}
                            maxLength={20}
                        />
                        <Text style={styles.hint}>Maksimum 20 karakter.</Text>
                    </View>

                    <View style={styles.infoBox}>
                        <Ionicons name="information-circle" size={24} color={Colors.primary} />
                        <Text style={styles.infoText}>
                            Klan kurarak 30 kişiye kadar takım oluşturabilir ve klan turnuvalarına katılabilirsiniz.
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={[styles.createBtn, { backgroundColor: '#EAB308' }]}
                        onPress={handleCreate}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <Text style={styles.createBtnText}>KLANI KUR</Text>
                        )}
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)'
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center'
    },
    headerTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 2
    },
    content: {
        padding: 24,
        alignItems: 'center'
    },
    imagePicker: {
        marginBottom: 30,
        position: 'relative'
    },
    imageConfig: {
        width: 120,
        height: 120,
        borderRadius: 60,
        borderWidth: 2,
        borderColor: Colors.primary
    },
    imagePlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: Colors.primary,
        borderStyle: 'dashed'
    },
    imageText: {
        color: Colors.primary,
        fontSize: 12,
        marginTop: 5,
        fontWeight: 'bold'
    },
    editBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: Colors.primary,
        width: 30,
        height: 30,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: Colors.background
    },
    formGroup: {
        width: '100%',
        marginBottom: 20
    },
    label: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        letterSpacing: 1
    },
    input: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        color: '#FFF',
        padding: 16,
        borderRadius: 16,
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)'
    },
    hint: {
        color: '#64748B',
        fontSize: 10,
        marginTop: 5,
        textAlign: 'right'
    },
    infoBox: {
        flexDirection: 'row',
        backgroundColor: 'rgba(34, 211, 238, 0.1)',
        padding: 16,
        borderRadius: 16,
        marginBottom: 30,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(34, 211, 238, 0.3)'
    },
    infoText: {
        color: '#22D3EE',
        fontSize: 12,
        marginLeft: 10,
        flex: 1,
        fontWeight: '500'
    },
    createBtn: {
        width: '100%',
        backgroundColor: Colors.primary,
        paddingVertical: 18,
        borderRadius: 16,
        alignItems: 'center',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10
    },
    createBtnText: {
        color: '#000',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1
    }
});
