import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Alert,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type ScrollViewInstance,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { AuthServiceError } from '../services/authService';
import { THEME } from '../constants/theme';
import { BrandLoader } from './BrandLoader';

const API_CONFIGURED = Boolean(process.env.EXPO_PUBLIC_API_BASE_URL);

export function AuthScreen() {
  const { signIn, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [transitionProgress] = useState(() => new Animated.Value(0));
  const [logoTravelDistance, setLogoTravelDistance] = useState(0);
  const [formReady, setFormReady] = useState(false);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollView = useRef<ScrollViewInstance>(null);

  const keepFocusedFieldVisible = () => {
    if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
    focusScrollTimer.current = setTimeout(() => {
      scrollView.current?.scrollToEnd({ animated: true });
    }, 250);
  };

  const completeLogoAnimation = useCallback(() => {
    transitionTimer.current = setTimeout(() => {
      Animated.timing(transitionProgress, {
          toValue: 1,
          duration: 720,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(({ finished }) => {
        if (finished) setFormReady(true);
      });
    }, 150);
  }, [transitionProgress]);

  useEffect(() => () => {
    if (transitionTimer.current) clearTimeout(transitionTimer.current);
    if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
    transitionProgress.stopAnimation();
  }, [transitionProgress]);

  const submit = async () => {
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 10) {
      setError('Use a password with at least 10 characters.');
      return;
    }
    if (mode === 'register' && displayName.trim().length < 2) {
      setError('Enter your name so your account is easy to identify.');
      return;
    }

    setBusy(true);
    try {
      const credentials = {
        email: normalizedEmail,
        password,
        ...(mode === 'register' ? { displayName: displayName.trim() } : {}),
      };
      if (mode === 'register') await register(credentials);
      else await signIn(credentials);
    } catch (submitError) {
      setError(submitError instanceof AuthServiceError ? submitError.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const showPasswordRecovery = () => {
    Alert.alert(
      'Password recovery',
      'Password reset is not set up yet. You can still create an account or sign in with your current password.'
    );
  };

  return (
    <SafeAreaView
      style={styles.safeArea}
      onLayout={(event) => {
        if (!logoTravelDistance) setLogoTravelDistance(Math.max(event.nativeEvent.layout.height / 2 - 66, 0));
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.logoTransition,
          {
            transform: [{ translateY: transitionProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [logoTravelDistance, 90],
            }) }],
          },
        ]}
      >
        <BrandLoader
          variant="brand"
          size={132}
          loop={false}
          duration={3600}
          onAnimationEnd={completeLogoAnimation}
        />
      </Animated.View>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          ref={scrollView}
          style={styles.scrollView}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <Animated.View
            pointerEvents={formReady ? 'auto' : 'none'}
            style={[
              styles.card,
              {
                opacity: transitionProgress,
                transform: [{ translateY: transitionProgress.interpolate({ inputRange: [0, 1], outputRange: [340, 0] }) }],
              },
            ]}
          >
            <View style={styles.headingRow}>
              <Text style={styles.title}>{mode === 'login' ? 'Login' : 'Sign up'}</Text>
              <View style={styles.quickActions}>
                <TouchableOpacity
                  onPress={() => {
                    setMode((current) => current === 'login' ? 'register' : 'login');
                    setError('');
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.quickAction}>{mode === 'login' ? 'Sign up' : 'Login'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={showPasswordRecovery} accessibilityRole="button">
                  <Text style={styles.quickAction}>Forgot password?</Text>
                </TouchableOpacity>
              </View>
            </View>

            {mode === 'register' ? (
              <View style={styles.field}>
                <TextInput
                  autoCapitalize="words"
                  autoComplete="name"
                  style={styles.input}
                  placeholder="Name"
                  placeholderTextColor={THEME.colors.textMuted}
                  value={displayName}
                  onChangeText={setDisplayName}
                  onFocus={keepFocusedFieldVisible}
                  returnKeyType="next"
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <TextInput
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                style={styles.input}
                placeholder="Email address"
                placeholderTextColor={THEME.colors.textMuted}
                value={email}
                onChangeText={setEmail}
                onFocus={keepFocusedFieldVisible}
                returnKeyType="next"
              />
            </View>

            <View style={styles.field}>
              <View style={styles.passwordWrap}>
                <TextInput
                  autoCapitalize="none"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  secureTextEntry={!showPassword}
                  style={[styles.input, styles.passwordInput]}
                  placeholder={mode === 'login' ? 'Password' : 'Password (10+ characters)'}
                  placeholderTextColor={THEME.colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={keepFocusedFieldVisible}
                  onSubmitEditing={submit}
                  returnKeyType="go"
                />
                <TouchableOpacity onPress={() => setShowPassword((value) => !value)} style={styles.showPassword} accessibilityRole="button">
                  <Text style={styles.showPasswordText}>{showPassword ? 'HIDE' : 'SHOW'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

            {!API_CONFIGURED ? <Text style={styles.configNotice}>Sign-in service is not connected yet.</Text> : null}

            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy || !API_CONFIGURED}
              onPress={submit}
              style={[styles.primaryButton, (busy || !API_CONFIGURED) && styles.disabledButton]}
              activeOpacity={0.85}
            >
              {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
              <Text style={styles.primaryButtonText}>
                {busy ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : (mode === 'login' ? 'Login' : 'Create account')}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: THEME.colors.accent },
  keyboard: { flex: 1, position: 'relative' },
  logoTransition: { position: 'absolute', zIndex: 2, top: 0, left: '50%', width: 132, height: 132, marginLeft: -66 },
  scrollView: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'flex-end' },
  card: {
    width: '100%', maxWidth: 460, alignSelf: 'center', backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 24,
    paddingTop: 25, paddingBottom: 28, shadowColor: '#171347', shadowOpacity: 0.12,
    shadowRadius: 18, shadowOffset: { width: 0, height: -5 }, elevation: 8,
  },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 21 },
  title: { color: THEME.colors.textPrimary, fontSize: 25, lineHeight: 31, fontWeight: '800' },
  quickActions: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  quickAction: { color: THEME.colors.accent, fontSize: 11, fontWeight: '700' },
  field: { marginBottom: 12 },
  input: {
    minHeight: 49, borderRadius: 11, backgroundColor: '#F7F7FA', borderWidth: 1,
    borderColor: '#E5E4EF', paddingHorizontal: 14, color: THEME.colors.textPrimary, fontSize: 14,
  },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 68 },
  showPassword: { position: 'absolute', right: 12, padding: 8 },
  showPasswordText: { color: THEME.colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  error: { color: THEME.colors.expense, fontSize: 12, lineHeight: 17, marginBottom: 10 },
  configNotice: { color: THEME.colors.textSecondary, fontSize: 11, lineHeight: 16, marginBottom: 10 },
  primaryButton: {
    minHeight: 49, borderRadius: 12, backgroundColor: THEME.colors.accent, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 3,
  },
  disabledButton: { opacity: 0.55 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
