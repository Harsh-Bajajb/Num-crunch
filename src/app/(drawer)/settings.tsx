import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Alert,
} from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { Header } from '../../components/Header';
import { SettingsRepository } from '../../database/repositories/settingsRepository';
import { useAuth } from '../../auth/AuthContext';
import { SyncConflict, SyncService } from '../../services/syncService';
import { BrandLoader } from '../../components/BrandLoader';

export default function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { user, signOut, syncNow, syncStatus, syncMessage, pendingSyncCount, conflictCount } = useAuth();

  const [hasPin, setHasPin] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showChangePinBox, setShowChangePinBox] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [syncConflicts, setSyncConflicts] = useState<SyncConflict[]>([]);

  const loadSettings = async () => {
    try {
      const pinSet = await SettingsRepository.hasPin();
      setHasPin(pinSet);
    } catch (e) {
      console.error(e);
    }
  };

  const loadSyncConflicts = async () => {
    try {
      setSyncConflicts(await SyncService.getConflicts());
    } catch (e) {
      console.error(e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSettings();
      loadSyncConflicts();
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setFeedback('');
    }, [])
  );

  const handleChangePin = async () => {
    setFeedback('');

    if (hasPin) {
      if (currentPin.length !== 4) {
        Alert.alert('Error', 'Please enter your current 4-digit PIN.');
        return;
      }
      const verified = await SettingsRepository.verifyPin(currentPin);
      if (!verified) {
        Alert.alert('Authentication Failed', 'Your current PIN is incorrect.');
        return;
      }
    }

    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      Alert.alert('Invalid PIN', 'New PIN must be exactly 4 numeric digits.');
      return;
    }

    if (newPin !== confirmPin) {
      Alert.alert('Mismatch', 'New PIN and Confirm PIN do not match.');
      return;
    }

    try {
      await SettingsRepository.setPin(newPin);
      setHasPin(true);
      setShowChangePinBox(false);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setFeedback('Security PIN successfully updated!');
      Alert.alert('Success', 'Security PIN has been updated.');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const handleRemovePin = () => {
    if (Alert.prompt) {
      Alert.prompt(
        'Remove PIN Protection',
        'Enter your current 4-digit PIN to remove PIN lock:',
        async (entered) => {
          if (entered) {
            const ok = await SettingsRepository.verifyPin(entered);
            if (ok) {
              await SettingsRepository.removePin();
              setHasPin(false);
              Alert.alert('PIN Removed', 'PIN protection is now disabled.');
            } else {
              Alert.alert('Error', 'Incorrect PIN.');
            }
          }
        },
        'secure-text'
      );
    } else {
      Alert.alert('Remove PIN', 'To remove your PIN, set it to blank in the change form or reset.');
    }
  };

  const confirmSignOut = () => {
    Alert.alert(
      'Sign out of NumCrunch?',
      'Your finance data stays on this device and remains linked to this account.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => { void signOut().catch(() => undefined); } },
      ]
    );
  };

  const resolveSyncConflict = async (conflict: SyncConflict, choice: 'device' | 'cloud') => {
    try {
      await SyncService.resolveConflict(conflict, choice);
      await loadSyncConflicts();
      await syncNow();
    } catch (e: any) {
      Alert.alert('Sync conflict', e?.message || 'Could not resolve this change.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="SETTINGS"
        subtitle="SECURITY & PREFERENCES"
        onMenuPress={() => navigation.openDrawer()}
      />

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {feedback ? (
          <View style={styles.feedbackBox}>
            <Ionicons name="checkmark-circle" size={16} color={THEME.colors.income} />
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>NUMCRUNCH ACCOUNT</Text>
          <Text style={styles.cardTitle}>{user?.email}</Text>
          <Text style={styles.cardDesc}>Changes are saved locally first and sent to your account when a connection is available.</Text>
          <View style={styles.syncStatusRow}>
            {syncStatus === 'syncing' ? <BrandLoader variant="light" size={28} style={styles.syncLoader} /> : null}
            <Text style={[styles.syncMessage, syncStatus === 'offline' ? styles.syncOffline : null]}>
              {syncMessage || (syncStatus === 'idle' ? 'Waiting to sync.' : 'Everything is up to date.')}
            </Text>
          </View>
          {pendingSyncCount > 0 ? <Text style={styles.syncDetail}>{pendingSyncCount} change(s) waiting to sync</Text> : null}
          {conflictCount > 0 ? <Text style={styles.conflictDetail}>{conflictCount} change(s) need your review</Text> : null}
          <TouchableOpacity style={styles.primaryBtn} onPress={() => { void syncNow(); }} disabled={syncStatus === 'syncing'}>
            <Text style={styles.primaryBtnText}>{syncStatus === 'syncing' ? 'SYNCING…' : 'SYNC NOW'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={confirmSignOut}>
            <Text style={styles.secondaryBtnText}>SIGN OUT</Text>
          </TouchableOpacity>
        </View>

        {syncConflicts.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardEyebrow}>NEEDS YOUR CHOICE</Text>
            <Text style={styles.cardTitle}>Changes made on more than one device</Text>
            <Text style={styles.cardDesc}>Choose which version to keep for each record. NumCrunch never silently overwrites a conflicting finance record.</Text>
            {syncConflicts.map((conflict) => {
              const data = JSON.parse(conflict.local_payload) as { name?: string; note?: string; date?: string; amount_paise?: number; deleted_at?: string | null };
              const cloudData = JSON.parse(conflict.server_payload) as { name?: string; note?: string; date?: string; amount_paise?: number; deleted_at?: string | null } | null;
              const describe = (record: typeof data | null) => {
                if (!record || record.deleted_at) return 'Deleted in cloud';
                if (!record.name && !record.date && !record.note && typeof record.amount_paise !== 'number') return 'Deleted on this device';
                if (conflict.entity === 'transaction') {
                  const amount = typeof record.amount_paise === 'number' ? ` · ₹${(record.amount_paise / 100).toFixed(2)}` : '';
                  return `${record.date || 'Transaction'} · ${record.note || 'No note'}${amount}`;
                }
                return record.name || `${conflict.entity} ${conflict.record_id}`;
              };
              return (
                <View key={`${conflict.entity}:${conflict.record_id}`} style={styles.conflictItem}>
                  <Text style={styles.conflictTitle}>{conflict.entity.toUpperCase()} · {conflict.record_id}</Text>
                  <Text style={styles.conflictVersion}>This device: {describe(data)}</Text>
                  <Text style={styles.conflictVersion}>Cloud: {describe(cloudData)}</Text>
                  <Text style={styles.conflictSub}>Choose the copy to keep</Text>
                  <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.primaryBtn} onPress={() => { void resolveSyncConflict(conflict, 'device'); }}>
                      <Text style={styles.primaryBtnText}>KEEP THIS DEVICE</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.secondaryBtn} onPress={() => { void resolveSyncConflict(conflict, 'cloud'); }}>
                      <Text style={styles.secondaryBtnText}>USE CLOUD COPY</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Security PIN Section */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardEyebrow}>ACCESS CONTROL</Text>
              <Text style={styles.cardTitle}>4-Digit PIN Protection</Text>
            </View>
            <View
              style={[
                styles.statusPill,
                hasPin ? styles.statusPillActive : styles.statusPillInactive,
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  hasPin ? styles.statusTextActive : styles.statusTextInactive,
                ]}
              >
                {hasPin ? 'PROTECTED' : 'NOT SET'}
              </Text>
            </View>
          </View>

          <Text style={styles.cardDesc}>
            Offline PIN lock prevents unauthorized access without relying on cloud credentials or
            biometrics.
          </Text>

          {!showChangePinBox ? (
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => setShowChangePinBox(true)}
              >
                <Text style={styles.primaryBtnText}>{hasPin ? 'CHANGE PIN' : 'SET PIN NOW'}</Text>
              </TouchableOpacity>

              {hasPin && (
                <TouchableOpacity style={styles.secondaryBtn} onPress={handleRemovePin}>
                  <Text style={styles.secondaryBtnText}>REMOVE PIN</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.formContainer}>
              {hasPin && (
                <View style={styles.formField}>
                  <Text style={styles.fieldLabel}>CURRENT PIN</Text>
                  <TextInput
                    style={styles.input}
                    secureTextEntry
                    keyboardType="numeric"
                    maxLength={4}
                    placeholder="••••"
                    value={currentPin}
                    onChangeText={setCurrentPin}
                  />
                </View>
              )}

              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>NEW 4-DIGIT PIN</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  keyboardType="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={newPin}
                  onChangeText={setNewPin}
                />
              </View>

              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>CONFIRM NEW PIN</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  keyboardType="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={confirmPin}
                  onChangeText={setConfirmPin}
                />
              </View>

              <View style={styles.btnRow}>
                <TouchableOpacity style={styles.primaryBtn} onPress={handleChangePin}>
                  <Text style={styles.primaryBtnText}>SAVE PIN</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setShowChangePinBox(false)}
                >
                  <Text style={styles.secondaryBtnText}>CANCEL</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Currency & Financial Accuracy Architecture */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>FINANCIAL ENGINE</Text>
          <Text style={styles.cardTitle}>Integer Paise Storage</Text>
          <Text style={styles.cardDesc}>
            All amounts are strictly calculated and stored as integer paise (1 Rupee = 100 paise)
            within SQLite to prevent floating-point calculation drift.
          </Text>
          <View style={styles.engineRow}>
            <Text style={styles.engineLabel}>Active Currency</Text>
            <Text style={styles.engineValue}>INR (₹) · Paise</Text>
          </View>
          <View style={[styles.engineRow, styles.borderTop]}>
            <Text style={styles.engineLabel}>Storage Precision</Text>
            <Text style={styles.engineValue}>64-bit Signed Integer</Text>
          </View>
          <View style={[styles.engineRow, styles.borderTop]}>
            <Text style={styles.engineLabel}>Local Database</Text>
            <Text style={styles.engineValue}>SQLite 3 with Foreign Keys & WAL</Text>
          </View>
        </View>

        {/* About Card */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>ABOUT</Text>
          <Text style={styles.cardTitle}>NumCrunch V2 foundation</Text>
          <Text style={styles.cardDesc}>
            Local-first finance tracking with account sign-in. Cloud financial sync is being added in stages.
          </Text>
          <View style={styles.engineRow}>
            <Text style={styles.engineLabel}>Version</Text>
            <Text style={styles.engineValue}>1.0.0</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: THEME.spacing.lg,
    paddingBottom: 40,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.incomeBg,
    borderColor: THEME.colors.incomeBorder,
    borderWidth: 1,
    padding: 10,
    marginBottom: THEME.spacing.md,
  },
  feedbackText: {
    fontSize: 11,
    color: THEME.colors.income,
    fontWeight: '600',
    flex: 1,
  },
  syncMessage: { color: THEME.colors.income, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: 2 },
  syncStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  syncLoader: { flex: 0, width: 28, height: 28, backgroundColor: THEME.colors.surfaceSubtle, borderRadius: 14 },
  syncOffline: { color: THEME.colors.textSecondary },
  syncDetail: { color: THEME.colors.textSecondary, fontSize: 11, marginTop: 6 },
  conflictDetail: { color: THEME.colors.gold, fontSize: 11, fontWeight: '700', marginTop: 6 },
  conflictItem: { paddingVertical: 13, borderTopWidth: 1, borderTopColor: THEME.colors.borderLight },
  conflictTitle: { color: THEME.colors.textPrimary, fontSize: 13, fontWeight: '700' },
  conflictVersion: { color: THEME.colors.textSecondary, fontSize: 11, lineHeight: 16, marginTop: 5 },
  conflictSub: { color: THEME.colors.textMuted, fontSize: 10, letterSpacing: 0.7, marginTop: 4, marginBottom: 9 },
  card: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  cardEyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    marginTop: 2,
  },
  cardDesc: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    lineHeight: 17,
    marginVertical: 10,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillActive: {
    backgroundColor: THEME.colors.incomeBg,
  },
  statusPillInactive: {
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  statusPillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statusTextActive: {
    color: THEME.colors.income,
  },
  statusTextInactive: {
    color: THEME.colors.textMuted,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    backgroundColor: THEME.colors.charcoal,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  formContainer: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
    paddingTop: 12,
  },
  formField: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: THEME.colors.textPrimary,
  },
  engineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  borderTop: {
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
  },
  engineLabel: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  engineValue: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
});
