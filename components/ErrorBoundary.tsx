import { Ionicons } from '@expo/vector-icons';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../constants/theme';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Uncaught error:', error, errorInfo);
    }

    private handleRetry = () => {
        this.setState({ hasError: false, error: null });
    };

    public render() {
        if (this.state.hasError) {
            return (
                <SafeAreaView style={styles.container}>
                    <ScrollView contentContainerStyle={styles.content}>
                        <View style={styles.iconContainer}>
                            <Ionicons name="alert-circle" size={80} color={Colors.error} />
                        </View>

                        <Text style={styles.title}>BİR HATA OLUŞTU</Text>

                        <Text style={styles.description}>
                            Uygulama beklenmedik bir sorunla karşılaştı. Endişelenmeyin, verileriniz güvende olabilir.
                        </Text>

                        {this.state.error && (
                            <View style={styles.errorCard}>
                                <Text style={styles.errorTitle}>Hata Detayı:</Text>
                                <Text style={styles.errorText}>{this.state.error.message}</Text>
                            </View>
                        )}

                        <TouchableOpacity
                            style={styles.retryButton}
                            onPress={this.handleRetry}
                        >
                            <Ionicons name="refresh" size={20} color="#000" />
                            <Text style={styles.retryButtonText}>YENİDEN DENE</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.backButton}
                            onPress={() => {
                                // Potentially reset state or go home
                                this.setState({ hasError: false, error: null });
                            }}
                        >
                            <Text style={styles.backButtonText}>ANA SAYFAYA DÖN</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </SafeAreaView>
            );
        }

        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    content: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 30,
    },
    iconContainer: {
        marginBottom: 20,
    },
    title: {
        color: '#FFF',
        fontSize: 22,
        fontWeight: '900',
        letterSpacing: 2,
        marginBottom: 15,
        textAlign: 'center',
    },
    description: {
        color: Colors.textSecondary,
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 30,
        lineHeight: 20,
    },
    errorCard: {
        width: '100%',
        backgroundColor: 'rgba(255, 59, 59, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255, 59, 59, 0.2)',
        borderRadius: 12,
        padding: 15,
        marginBottom: 30,
    },
    errorTitle: {
        color: Colors.error,
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 5,
    },
    errorText: {
        color: '#FFF',
        fontSize: 13,
        fontFamily: 'monospace',
    },
    retryButton: {
        backgroundColor: Colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 30,
        borderRadius: 12,
        width: '100%',
        justifyContent: 'center',
        marginBottom: 15,
    },
    retryButtonText: {
        color: '#000',
        fontWeight: '900',
        marginLeft: 10,
        fontSize: 15,
    },
    backButton: {
        paddingVertical: 10,
    },
    backButtonText: {
        color: Colors.primary,
        fontSize: 13,
        fontWeight: 'bold',
        opacity: 0.8,
    }
});
