import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Text, TouchableOpacity, AppState, AppStateStatus, StyleSheet } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { getDatabase } from '../database/db';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { PinLockOverlay } from '../components/PinLockOverlay';
import { BrandLoader } from '../components/BrandLoader';
import { THEME } from '../constants/theme';
import { AuthProvider, useAuth } from '../auth/AuthContext';
import { AuthScreen } from '../components/AuthScreen';
import type { AuthUser } from '../types/auth';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const didHideSplash = useRef(false);
  const [dbReady, setDbReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const init = async () => {
    setInitError(null);
    try {
      await getDatabase();
      setDbReady(true);
    } catch (e: any) {
      console.error('Initialization error:', e);
      setInitError(e?.message || 'Database initialization failed.');
    }
  };

  const hideNativeSplash = useCallback(() => {
    if (didHideSplash.current) return;
    didHideSplash.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    void Promise.resolve().then(init);
  }, []);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={styles.root}>
      <View style={styles.root}>
        <AuthProvider>
          <StartupGate
            dbReady={dbReady}
            initError={initError}
            onRetry={init}
            hideNativeSplash={hideNativeSplash}
          />
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}

function StartupGate({
  dbReady,
  initError,
  onRetry,
  hideNativeSplash,
}: {
  dbReady: boolean;
  initError: string | null;
  onRetry: () => void;
  hideNativeSplash: () => void;
}) {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (initError || (dbReady && !loading)) hideNativeSplash();
  }, [dbReady, hideNativeSplash, initError, loading]);

  if (initError) {
    return (
      <View style={styles.errorContainer} onLayout={hideNativeSplash}>
        <Text style={styles.errorTitle}>Database Error</Text>
        <Text style={styles.errorSub}>{initError}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.8}>
          <Text style={styles.retryBtnText}>Retry Connection</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!dbReady || loading) {
    // Keep the configured native splash visible until startup is ready.
    return <View style={styles.loadingContainer} />;
  }

  return <AuthenticatedApp user={user} />;
}

function AuthenticatedApp({ user }: { user: AuthUser | null }) {
  const [isLocked, setIsLocked] = useState(false);
  const [pinCheckedForUser, setPinCheckedForUser] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void SettingsRepository.hasPin()
      .then((hasPin) => {
        if (active) {
          setIsLocked(hasPin);
          setPinCheckedForUser(user.id);
        }
      })
      .catch(() => {
        if (active) {
          setIsLocked(false);
          setPinCheckedForUser(user.id);
        }
      });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const subscription = AppState.addEventListener('change', async (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        const hasPin = await SettingsRepository.hasPin();
        if (hasPin) setIsLocked(true);
      }
    });
    return () => subscription.remove();
  }, [user]);

  useEffect(() => {
    if (!user) return;
  }, [user]);

  if (!user) {
    return <>
      <StatusBar style="light" />
      <AuthScreen />
    </>;
  }

  if (pinCheckedForUser !== user.id) {
    return <BrandLoader variant="brand" label="Securing your account" />;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: THEME.colors.background },
        }}
      >
        <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
        <Stack.Screen name="modal/transaction" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="modal/account" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="modal/category" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="modal/transaction-detail" options={{ presentation: 'modal', headerShown: false }} />
      </Stack>
      <PinLockOverlay visible={isLocked} onUnlocked={() => setIsLocked(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  loadingContainer: { flex: 1, backgroundColor: THEME.colors.accent },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: THEME.colors.background,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: THEME.colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
});
