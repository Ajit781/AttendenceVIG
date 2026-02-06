import { resetUserPassword } from "@/api";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Send } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width, height } = Dimensions.get('window');

export default function ResetPasswordScreen() {
    const [email, setEmail] = useState("");
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    // Visibility toggles
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 600,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    // Clear fields when leaving/entering the screen
    useFocusEffect(
        useCallback(() => {
            return () => {
                setEmail("");
                setOldPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setMessage(null);
                setShowOldPassword(false);
                setShowNewPassword(false);
                setShowConfirmPassword(false);
            };
        }, [])
    );

    const handleResetPassword = async () => {
        setMessage(null);
        if (!email.trim() || !oldPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
            setMessage({
                text: "Please fill in all fields.",
                type: 'error'
            });
            return;
        }

        if (newPassword !== confirmPassword) {
            setMessage({
                text: "New passwords do not match.",
                type: 'error'
            });
            return;
        }

        setIsLoading(true);
        try {
            const data = await resetUserPassword(email.trim(), oldPassword, newPassword);
            console.log('reset password data', data);

            if (data?.status === 0 || data?.status === 200) {
                setMessage({
                    text: data?.message || "Password updated successfully!",
                    type: 'success'
                });
                // Reset form fields
                setEmail("");
                setOldPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setShowOldPassword(false);
                setShowNewPassword(false);
                setShowConfirmPassword(false);
            } else {
                setMessage({
                    text: data?.message || "Failed to reset password. Please try again.",
                    type: 'error'
                });
            }
        } catch (error: any) {
            setMessage({
                text: "An exception occurred. Please check your connection and try again.",
                type: 'error'
            });
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const isFormValid = email.trim() && oldPassword.trim() && newPassword.trim() && confirmPassword.trim() && newPassword === confirmPassword;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

            {/* Background Accents */}
            <View style={styles.backgroundAccent} />

            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => router.back()}
                        style={styles.backButton}
                        activeOpacity={0.7}
                    >
                        <ArrowLeft size={24} color="#1E293B" />
                    </TouchableOpacity>
                </View>

                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={styles.keyboardView}
                >
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                            {/* Icon / Branding Section */}
                            <View style={styles.iconContainer}>
                                <View style={styles.iconWrapper}>
                                    <Mail size={40} color="#6366F1" />
                                </View>
                                <Text style={styles.title}>Reset Password</Text>
                                <Text style={styles.subtitle}>
                                    Set a new password for your account. Enter your registered ID, old password, and new password below.
                                </Text>
                            </View>

                            {/* Form Section */}
                            <View style={styles.formContainer}>
                                <View style={styles.inputWrapper}>
                                    <Text style={styles.inputLabel}>Email / Employee ID</Text>
                                    <View style={styles.inputContainer}>
                                        <View style={styles.inputIcon}>
                                            <Mail size={20} color="#6366F1" />
                                        </View>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Enter your registered ID"
                                            placeholderTextColor="#94A3B8"
                                            value={email}
                                            onChangeText={(text) => {
                                                setEmail(text);
                                                if (message) setMessage(null);
                                            }}
                                            onFocus={() => {
                                                if (message) setMessage(null);
                                            }}
                                            autoCapitalize="none"
                                            autoCorrect={false}
                                            keyboardType="email-address"
                                        />
                                    </View>
                                </View>

                                {/* Old Password */}
                                <View style={styles.inputWrapper}>
                                    <Text style={styles.inputLabel}>Old Password</Text>
                                    <View style={styles.inputContainer}>
                                        <View style={styles.inputIcon}>
                                            <Lock size={20} color="#6366F1" />
                                        </View>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Enter old password"
                                            placeholderTextColor="#94A3B8"
                                            value={oldPassword}
                                            onChangeText={(text) => {
                                                setOldPassword(text);
                                                if (message) setMessage(null);
                                            }}
                                            onFocus={() => {
                                                if (message) setMessage(null);
                                            }}
                                            secureTextEntry={!showOldPassword}
                                        />
                                        <TouchableOpacity
                                            style={styles.visibilityToggle}
                                            onPress={() => setShowOldPassword(!showOldPassword)}
                                        >
                                            {showOldPassword ? <EyeOff size={20} color="#94A3B8" /> : <Eye size={20} color="#94A3B8" />}
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* New Password */}
                                <View style={styles.inputWrapper}>
                                    <Text style={styles.inputLabel}>New Password</Text>
                                    <View style={styles.inputContainer}>
                                        <View style={styles.inputIcon}>
                                            <Lock size={20} color="#6366F1" />
                                        </View>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Enter new password"
                                            placeholderTextColor="#94A3B8"
                                            value={newPassword}
                                            onChangeText={(text) => {
                                                setNewPassword(text);
                                                if (message) setMessage(null);
                                            }}
                                            onFocus={() => {
                                                if (message) setMessage(null);
                                            }}
                                            secureTextEntry={!showNewPassword}
                                        />
                                        <TouchableOpacity
                                            style={styles.visibilityToggle}
                                            onPress={() => setShowNewPassword(!showNewPassword)}
                                        >
                                            {showNewPassword ? <EyeOff size={20} color="#94A3B8" /> : <Eye size={20} color="#94A3B8" />}
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* Confirm New Password */}
                                <View style={styles.inputWrapper}>
                                    <Text style={styles.inputLabel}>Confirm New Password</Text>
                                    <View style={styles.inputContainer}>
                                        <View style={styles.inputIcon}>
                                            <Lock size={20} color="#6366F1" />
                                        </View>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Confirm new password"
                                            placeholderTextColor="#94A3B8"
                                            value={confirmPassword}
                                            onChangeText={(text) => {
                                                setConfirmPassword(text);
                                                if (message) setMessage(null);
                                            }}
                                            onFocus={() => {
                                                if (message) setMessage(null);
                                            }}
                                            secureTextEntry={!showConfirmPassword}
                                        />
                                        <TouchableOpacity
                                            style={styles.visibilityToggle}
                                            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                        >
                                            {showConfirmPassword ? <EyeOff size={20} color="#94A3B8" /> : <Eye size={20} color="#94A3B8" />}
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {newPassword && confirmPassword && newPassword !== confirmPassword && (
                                    <Text style={styles.inlineError}>Passwords do not match</Text>
                                )}

                                {message && (
                                    <View style={[
                                        styles.messageContainer,
                                        message.type === 'success' ? styles.successMessage : styles.errorMessage
                                    ]}>
                                        <Text style={[
                                            styles.messageText,
                                            message.type === 'success' ? styles.successText : styles.errorText
                                        ]}>
                                            {message.text}
                                        </Text>
                                    </View>
                                )}

                                <TouchableOpacity
                                    style={[styles.resetButton, (!isFormValid || isLoading) && styles.buttonDisabled]}
                                    onPress={handleResetPassword}
                                    disabled={!isFormValid || isLoading}
                                    activeOpacity={0.8}
                                >
                                    {isLoading ? (
                                        <ActivityIndicator color="#FFFFFF" size="small" />
                                    ) : (
                                        <>
                                            <Text style={styles.resetButtonText}>Reset Password</Text>
                                            <Send size={18} color="#FFFFFF" />
                                        </>
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => router.back()}
                                    style={styles.cancelLink}
                                >
                                    <Text style={styles.cancelText}>Back to Login</Text>
                                </TouchableOpacity>
                            </View>
                        </Animated.View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    backgroundAccent: {
        position: 'absolute',
        top: 0,
        right: 0,
        width: width * 0.4,
        height: width * 0.4,
        backgroundColor: '#6366F1',
        opacity: 0.05,
        borderBottomLeftRadius: 100,
    },
    safeArea: {
        flex: 1,
    },
    header: {
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    keyboardView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        padding: 24,
        justifyContent: 'center',
    },
    content: {
        alignItems: 'center',
    },
    iconContainer: {
        alignItems: 'center',
        marginBottom: 40,
    },
    iconWrapper: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#EEF2FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    title: {
        fontSize: 26,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 12,
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 15,
        color: '#64748B',
        textAlign: 'center',
        lineHeight: 22,
        paddingHorizontal: 10,
    },
    formContainer: {
        width: '100%',
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 24,
        shadowColor: '#6366F1',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 15,
        elevation: 4,
        borderWidth: 1,
        borderColor: 'rgba(226, 232, 240, 0.8)',
    },
    inputWrapper: {
        marginBottom: 24,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#475569',
        marginBottom: 8,
        marginLeft: 4,
    },
    inputContainer: {
        position: 'relative',
        flexDirection: 'row',
        alignItems: 'center',
    },
    inputIcon: {
        position: 'absolute',
        left: 16,
        zIndex: 1,
    },
    input: {
        flex: 1,
        backgroundColor: '#F8FAFC',
        borderRadius: 16,
        paddingLeft: 48,
        paddingRight: 48,
        paddingVertical: 16,
        fontSize: 15,
        color: '#1E293B',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    visibilityToggle: {
        position: 'absolute',
        right: 16,
        padding: 4,
    },
    inlineError: {
        color: '#DC2626',
        fontSize: 13,
        marginBottom: 16,
        marginLeft: 4,
        fontWeight: '500',
    },
    resetButton: {
        backgroundColor: '#6366F1',
        borderRadius: 16,
        paddingVertical: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#6366F1',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 6,
        marginBottom: 20,
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    resetButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
        marginRight: 10,
    },
    cancelLink: {
        alignItems: 'center',
    },
    cancelText: {
        color: '#64748B',
        fontSize: 14,
        fontWeight: '600',
    },
    messageContainer: {
        padding: 12,
        borderRadius: 12,
        marginBottom: 20,
        alignItems: 'center',
    },
    successMessage: {
        backgroundColor: '#ECFDF5',
        borderWidth: 1,
        borderColor: '#A7F3D0',
    },
    errorMessage: {
        backgroundColor: '#FEF2F2',
        borderWidth: 1,
        borderColor: '#FECACA',
    },
    messageText: {
        fontSize: 13,
        fontWeight: '500',
        textAlign: 'center',
    },
    successText: {
        color: '#065F46',
    },
    errorText: {
        color: '#991B1B',
    },
});
