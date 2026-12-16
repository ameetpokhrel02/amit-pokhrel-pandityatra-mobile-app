import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

import { loginPassword, registerUser, requestOTP, verifyTOTP } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { signInWithGoogle, GoogleSignInCancelled } from '@/features/auth/google-auth';

const RECENT_ROLE_KEY = 'recent_selected_role';

type RoleOption = 'user' | 'pandit' | 'vendor';
type AuthMode = 'signin' | 'register';

const COLORS = {
  bgPaper: '#FAF7F2',
  cardBg: '#FFFFFF',
  sandPill: '#EFE9DF',
  borderSand: '#E6DFD3',
  textCharcoal: '#231F1A',
  textMuted: '#6E6456',
  textLabel: '#7D7263',
  terracotta: '#D95D39',
  terracottaTint: '#FDF3EF',
};

const ROLES: {
  id: RoleOption;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'user', label: 'Customer', icon: 'person' },
  { id: 'pandit', label: 'Pandit', icon: 'school' },
  { id: 'vendor', label: 'Vendor', icon: 'storefront' },
];

export default function RoleSelectionScreen() {
  const router = useRouter();
  const { login, continueAsGuest } = useAuthStore();

  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [selectedRole, setSelectedRole] = useState<RoleOption>('user');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // 2FA verification state when backend returns requires_2fa
  const [preAuthId, setPreAuthId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');

  useEffect(() => {
    const loadRecentRole = async () => {
      try {
        const value = await AsyncStorage.getItem(RECENT_ROLE_KEY);
        if (value === 'user' || value === 'pandit' || value === 'vendor') {
          setSelectedRole(value);
        }
      } catch {
        // Ignore storage read failures
      }
    };
    loadRecentRole();
  }, []);

  const handleSelectRole = async (role: RoleOption) => {
    setSelectedRole(role);
    try {
      await AsyncStorage.setItem(RECENT_ROLE_KEY, role);
    } catch {
      // Ignore storage write failures
    }
  };

  const navigateByRole = (roleValue?: string) => {
    const targetRole = roleValue || selectedRole;
    if (targetRole === 'pandit') {
      router.replace('/(pandit)' as any);
    } else if (targetRole === 'vendor') {
      router.replace('/(vendor)' as any);
    } else {
      router.replace('/(customer)' as any);
    }
  };

  const isEmailInput = (val: string) => val.includes('@');

  const normalizePhone = (val: string) => {
    const cleaned = val.trim().replace(/\s+/g, '');
    if (cleaned.startsWith('+')) return cleaned;
    if (/^9\d{9}$/.test(cleaned)) return `+977${cleaned}`;
    return cleaned;
  };

  const handlePrimarySubmit = async () => {
    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      Toast.show({
        type: 'error',
        text1: 'Required Fields',
        text2: 'Please enter your mobile number or email and password.',
      });
      return;
    }

    if (authMode === 'register' && !fullName.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Full Name Required',
        text2: 'Please enter your full name to register.',
      });
      return;
    }

    const isEmail = isEmailInput(trimmedId);
    const phoneNumber = !isEmail ? normalizePhone(trimmedId) : undefined;
    const email = isEmail ? trimmedId : undefined;

    try {
      setLoading(true);

      if (authMode === 'signin') {
        const payload = email
          ? { email, password }
          : { phone_number: phoneNumber, password };

        const res = await loginPassword(payload);

        if (res.data?.requires_2fa) {
          setPreAuthId(res.data.pre_auth_id);
          return;
        }
        if (res.data?.requires_setup) {
          Toast.show({
            type: 'info',
            text1: '2FA Setup Required',
            text2: 'Please complete 2FA setup on your account.',
          });
          return;
        }

        const tokens = { access: res.data.access, refresh: res.data.refresh };
        const userData = res.data.user || {
          id: String(res.data.user_id || ''),
          name: res.data.full_name || '',
          phone: phoneNumber || '',
          email: email || '',
          role: res.data.role || (selectedRole === 'user' ? 'customer' : selectedRole),
        };

        await login(userData, tokens);
        Toast.show({ type: 'success', text1: 'Welcome back!' });
        navigateByRole(userData.role);
      } else {
        const registerPayload = {
          full_name: fullName.trim(),
          ...(email ? { email } : {}),
          ...(phoneNumber ? { phone_number: phoneNumber } : {}),
          password,
          role: selectedRole,
        };

        const res = await registerUser(registerPayload);

        if (res.data?.access && res.data?.refresh) {
          const tokens = { access: res.data.access, refresh: res.data.refresh };
          const userData = res.data.user || {
            id: String(res.data.user_id || ''),
            name: fullName.trim(),
            phone: phoneNumber || '',
            email: email || '',
            role: res.data.role || (selectedRole === 'user' ? 'customer' : selectedRole),
          };
          await login(userData, tokens);
          Toast.show({ type: 'success', text1: 'Account Created!' });
          navigateByRole(userData.role);
        } else if (phoneNumber) {
          await requestOTP({ phone_number: phoneNumber }).catch(() => {});
          Toast.show({
            type: 'success',
            text1: 'Account Created',
            text2: 'Please verify the OTP sent to your phone.',
          });
          router.push({
            pathname: '/(auth)/user/otp',
            params: { phone: phoneNumber, email: email || '', mode: 'register' },
          } as any);
        } else {
          Toast.show({
            type: 'success',
            text1: 'Account Created',
            text2: 'You can now sign in with your credentials.',
          });
          setAuthMode('signin');
        }
      }
    } catch (e: any) {
      const msg =
        e?.response?.data?.detail ||
        e?.response?.data?.error ||
        e?.message ||
        'Authentication failed. Please try again.';
      Toast.show({ type: 'error', text1: 'Error', text2: String(msg) });
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async () => {
    if (!preAuthId || totpCode.trim().length < 6) {
      Toast.show({ type: 'error', text1: 'Invalid Code', text2: 'Enter your 6-digit authenticator code.' });
      return;
    }
    try {
      setLoading(true);
      const res = await verifyTOTP(totpCode.trim(), preAuthId);
      const tokens = { access: res.data.access, refresh: res.data.refresh };
      const userData = res.data.user || {
        id: String(res.data.user_id || ''),
        name: res.data.full_name || '',
        phone: '',
        role: res.data.role || 'customer',
      };
      await login(userData, tokens);
      setPreAuthId(null);
      setTotpCode('');
      navigateByRole(userData.role);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: '2FA Failed',
        text2: e?.response?.data?.detail || 'Invalid 2FA code.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGooglePress = async () => {
    try {
      setLoading(true);
      const data = await signInWithGoogle(selectedRole);

      if (data?.requires_2fa && data.pre_auth_id) {
        setPreAuthId(data.pre_auth_id);
        return;
      }

      if (!data?.access || !data?.refresh) {
        throw new Error('Google login did not return app tokens.');
      }

      const userData = data.user || {
        id: String(data.user?.id || ''),
        name: data.user?.full_name || data.user?.name || '',
        phone: data.user?.phone_number || '',
        email: data.user?.email || '',
        role: data.role || (selectedRole === 'user' ? 'customer' : selectedRole),
      };

      await login(userData, { access: data.access, refresh: data.refresh });
      Toast.show({ type: 'success', text1: 'Signed in with Google' });
      navigateByRole(userData.role);
    } catch (e: any) {
      if (e instanceof GoogleSignInCancelled) return;
      Toast.show({
        type: 'error',
        text1: 'Google Sign-In Failed',
        text2: e?.response?.data?.detail || e?.message || 'Unable to sign in with Google.',
      });
    } finally {
      setLoading(false);
    }
  };

  const looksLikePhone = identifier.length > 0 && !identifier.includes('@') && /^[\d+\s-]+$/.test(identifier);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Brand Header */}
          <View style={styles.header}>
            <View style={styles.avatarRing}>
              <Image
                source={require('@/assets/images/pandit-logo.png')}
                style={styles.mascotImage}
                contentFit="contain"
              />
            </View>
            <Text style={styles.appName}>PanditYatra</Text>
            <Text style={styles.tagline}>Spiritual Services at Your Fingertips</Text>
          </View>

          {preAuthId ? (
            <View style={styles.cardBlock}>
              <Text style={styles.sectionLabel}>TWO-FACTOR AUTHENTICATION</Text>
              <View style={styles.inputBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.terracotta} style={{ marginRight: 10 }} />
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter 6-digit 2FA code"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={totpCode}
                  onChangeText={setTotpCode}
                />
              </View>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleVerify2FA}
                disabled={loading}
                activeOpacity={0.88}
              >
                {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryBtnText}>Verify Code</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setPreAuthId(null)} style={styles.secondaryLink}>
                <Text style={styles.secondaryLinkText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* 2. Unified Sign In / Register Segmented Toggle */}
              <View style={styles.segmentedContainer}>
                <TouchableOpacity
                  style={[styles.segmentTab, authMode === 'signin' && styles.segmentTabActive]}
                  onPress={() => setAuthMode('signin')}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.segmentText, authMode === 'signin' && styles.segmentTextActive]}>
                    Sign In
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segmentTab, authMode === 'register' && styles.segmentTabActive]}
                  onPress={() => setAuthMode('register')}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.segmentText, authMode === 'register' && styles.segmentTextActive]}>
                    Register
                  </Text>
                </TouchableOpacity>
              </View>

              {/* 3. Compact 3-Column Role Selector Pills */}
              <View style={styles.roleSection}>
                <Text style={styles.sectionLabel}>CHOOSE YOUR ROLE</Text>
                <View style={styles.roleRow}>
                  {ROLES.map((role) => {
                    const isActive = selectedRole === role.id;
                    return (
                      <TouchableOpacity
                        key={role.id}
                        style={[styles.rolePill, isActive && styles.rolePillActive]}
                        onPress={() => handleSelectRole(role.id)}
                        activeOpacity={0.85}
                      >
                        <Ionicons
                          name={role.icon}
                          size={16}
                          color={isActive ? COLORS.terracotta : COLORS.textMuted}
                        />
                        <Text style={[styles.rolePillText, isActive && styles.rolePillTextActive]}>
                          {role.label}
                        </Text>
                        {isActive && (
                          <View style={styles.roleCheckBadge}>
                            <Ionicons name="checkmark" size={10} color="#FFF" />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 4. Clean Input Fields */}
              <View style={styles.formSection}>
                {authMode === 'register' && (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Full Name</Text>
                    <View style={styles.inputBox}>
                      <Ionicons name="person-outline" size={18} color={COLORS.textMuted} style={{ marginRight: 10 }} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="Enter your full name"
                        placeholderTextColor="#9CA3AF"
                        value={fullName}
                        onChangeText={setFullName}
                        autoCapitalize="words"
                      />
                    </View>
                  </View>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Mobile Number / Email</Text>
                  <View style={styles.inputBox}>
                    {looksLikePhone ? (
                      <View style={styles.nepalPrefix}>
                        <Text style={styles.nepalFlag}>🇳🇵</Text>
                        <Text style={styles.nepalCode}>+977</Text>
                      </View>
                    ) : (
                      <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} style={{ marginRight: 10 }} />
                    )}
                    <TextInput
                      style={styles.textInput}
                      placeholder="+977 98******** or email"
                      placeholderTextColor="#9CA3AF"
                      value={identifier}
                      onChangeText={setIdentifier}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <View style={styles.passwordHeaderRow}>
                    <Text style={styles.fieldLabel}>Password</Text>
                    {authMode === 'signin' && (
                      <TouchableOpacity onPress={() => router.push('/(auth)/user/forgot-password' as any)}>
                        <Text style={styles.forgotText}>Forgot Password?</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="••••••••••••"
                      placeholderTextColor="#9CA3AF"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={COLORS.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Primary CTA */}
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handlePrimarySubmit}
                  disabled={loading}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {authMode === 'signin' ? 'Continue' : 'Create Account'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* 5. 1-Tap Google Sign-In & Legal Footer */}
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>Or Continue With</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity
                style={styles.googleBtn}
                onPress={handleGooglePress}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-google" size={18} color="#EA4335" />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </TouchableOpacity>

              {selectedRole === 'user' && (
                <TouchableOpacity
                  style={styles.guestBtn}
                  onPress={async () => {
                    await continueAsGuest();
                    router.replace('/(customer)' as any);
                  }}
                >
                  <Text style={styles.guestBtnText}>Explore as Guest →</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          <Text style={styles.footerText}>
            By continuing, you agree to our{' '}
            <Text
              style={styles.footerLink}
              onPress={() => router.push('/(customer)/legal/terms-of-service' as any)}
            >
              Terms
            </Text>
            {' & '}
            <Text
              style={styles.footerLink}
              onPress={() => router.push('/(customer)/legal/privacy-policy' as any)}
            >
              Privacy Policy
            </Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgPaper,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 28,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFF3E8',
    borderWidth: 1.5,
    borderColor: '#E6DFD3',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 10,
  },
  mascotImage: {
    width: 74,
    height: 84,
    marginTop: 6,
  },
  appName: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textCharcoal,
    letterSpacing: -0.4,
  },
  tagline: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '500',
    marginTop: 3,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.sandPill,
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentTabActive: {
    backgroundColor: COLORS.cardBg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: COLORS.terracotta,
  },
  roleSection: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.textLabel,
    marginBottom: 8,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rolePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1.2,
    borderColor: COLORS.borderSand,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 6,
    position: 'relative',
  },
  rolePillActive: {
    borderColor: COLORS.terracotta,
    backgroundColor: COLORS.terracottaTint,
  },
  rolePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  rolePillTextActive: {
    color: COLORS.terracotta,
  },
  roleCheckBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formSection: {
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textCharcoal,
  },
  passwordHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.terracotta,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.borderSand,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  nepalPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 8,
    marginRight: 8,
    borderRightWidth: 1,
    borderRightColor: COLORS.borderSand,
  },
  nepalFlag: {
    fontSize: 15,
  },
  nepalCode: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textCharcoal,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textCharcoal,
  },
  primaryBtn: {
    backgroundColor: COLORS.terracotta,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: COLORS.terracotta,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.borderSand,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.borderSand,
    height: 48,
    borderRadius: 14,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textCharcoal,
  },
  guestBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 4,
  },
  guestBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.terracotta,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 14,
    lineHeight: 17,
  },
  footerLink: {
    color: COLORS.terracotta,
    fontWeight: '700',
  },
  cardBlock: {
    gap: 12,
    marginVertical: 12,
  },
  secondaryLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.terracotta,
  },
});
