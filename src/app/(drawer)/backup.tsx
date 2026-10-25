import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { Header } from '../../components/Header';
import { BackupService } from '../../services/backupService';
import { StorageService } from '../../services/storageService';

export default function BackupScreen() {
  const navigation = useNavigation<any>();

  const [backups, setBackups] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const loadBackups = async () => {
    setLoading(true);
    try {
      const items = await BackupService.listLocalBackups();
      setBackups(items);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadBackups();
    }, [])
  );

  const handleCreateBackup = async () => {
    setBackingUp(true);
    setStatusMessage('');
    try {
      const result = await BackupService.createBackup();
      if (result.success) {
        setStatusMessage(result.message);
        Alert.alert('Backup Succeeded', result.message);
        await loadBackups();
      } else {
        Alert.alert('Backup Failed', result.message);
      }
    } catch (err: any) {
      Alert.alert('Backup Error', err.message);
    } finally {
      setBackingUp(false);
    }
  };

  const handleSelectSafFolder = async () => {
    try {
      const uri = await StorageService.requestSafPermission();
      if (uri) {
        Alert.alert('Storage Configured', 'Selected directory will be used for future backups and PDF reports.');
      } else {
        Alert.alert('Permission Not Granted', 'Standard application document storage will be used.');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const handleRestoreBackup = (item: any) => {
    Alert.alert(
      'Safe Database Restore',
      `Restoring will replace the current active database with:\n\n${item.name}\n\nThe backup will be validated (SQLite header, table schema, and integrity check) prior to replacing. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Verify & Restore',
          style: 'destructive',
          onPress: async () => {
            setRestoring(true);
            try {
              const res = await BackupService.restoreBackup(item.uri);
              if (res.success) {
                Alert.alert('Success', 'Database restored and validated successfully!');
              } else {
                Alert.alert('Restore Aborted', res.message);
              }
            } catch (err: any) {
              Alert.alert('Restore Error', err.message);
            } finally {
              setRestoring(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="BACKUP & RESTORE"
        subtitle="DATA SAFETY & ARCHIVE"
        onMenuPress={() => navigation.openDrawer()}
      />

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoIconBox}>
            <Ionicons name="shield-checkmark" size={24} color={THEME.colors.accent} />
          </View>
          <Text style={styles.infoTitle}>OFFLINE DATA PROTECTION</Text>
          <Text style={styles.infoBody}>
            Your finances are stored in a local SQLite database on your device. Backups are exported
            to Documents/PersonalFinanceTracker/Backups/ so you never lose your records.
          </Text>
        </View>

        {statusMessage ? (
          <View style={styles.statusBox}>
            <Ionicons name="checkmark-circle" size={16} color={THEME.colors.income} />
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>
        ) : null}

        {/* Backup Action Section */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>CREATE SNAPSHOT</Text>
          <Text style={styles.cardTitle}>Export SQLite Database Backup</Text>
          <Text style={styles.cardDesc}>
            Performs an integrity verification and dumps the entire database into a standalone
            .db file.
          </Text>

          <TouchableOpacity
            style={[styles.primaryBtn, backingUp && styles.btnDisabled]}
            onPress={handleCreateBackup}
            disabled={backingUp}
          >
            {backingUp ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>BACK UP NOW</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Android Storage Access Framework Config */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>STORAGE PERMISSIONS</Text>
          <Text style={styles.cardTitle}>Android Storage Access Framework (SAF)</Text>
          <Text style={styles.cardDesc}>
            Grant access to your device&apos;s Documents folder so exports can be accessed by your file
            manager.
          </Text>

          <TouchableOpacity style={styles.secondaryBtn} onPress={handleSelectSafFolder}>
            <Ionicons name="folder-open-outline" size={18} color={THEME.colors.textPrimary} />
            <Text style={styles.secondaryBtnText}>SELECT DOCUMENTS FOLDER</Text>
          </TouchableOpacity>
        </View>

        {/* Available Backups List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionEyebrow}>SAVED BACKUPS ({backups.length})</Text>
          <TouchableOpacity onPress={loadBackups}>
            <Text style={styles.refreshLink}>Refresh</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.backupsListCard}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={THEME.colors.accent} />
            </View>
          ) : backups.length > 0 ? (
            backups.map((item, index) => (
              <View
                key={item.name}
                style={[styles.backupRow, index === backups.length - 1 && styles.lastRow]}
              >
                <View style={styles.backupLeft}>
                  <Ionicons name="server-outline" size={20} color={THEME.colors.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.backupName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.backupMeta}>
                      {(item.size / 1024).toFixed(1)} KB · {new Date(item.modificationTime < 1e12 ? item.modificationTime * 1000 : item.modificationTime).toLocaleString()}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.restoreBtn, restoring && styles.btnDisabled]}
                  onPress={() => handleRestoreBackup(item)}
                  disabled={restoring}
                >
                  <Text style={styles.restoreBtnText}>RESTORE</Text>
                </TouchableOpacity>
              </View>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No local backups created yet.</Text>
            </View>
          )}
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
  infoCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
  },
  infoIconBox: {
    width: 40,
    height: 40,
    backgroundColor: THEME.colors.accentLight,
    borderWidth: 1,
    borderColor: THEME.colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  infoTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: THEME.colors.textPrimary,
    marginBottom: 4,
  },
  infoBody: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    lineHeight: 18,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.incomeBg,
    borderColor: THEME.colors.incomeBorder,
    borderWidth: 1,
    padding: 10,
    marginBottom: THEME.spacing.md,
  },
  statusText: {
    fontSize: 11,
    color: THEME.colors.income,
    fontWeight: '600',
    flex: 1,
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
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
    marginVertical: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    lineHeight: 17,
    marginBottom: 14,
  },
  primaryBtn: {
    backgroundColor: THEME.colors.charcoal,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  sectionEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
  },
  refreshLink: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.accent,
  },
  backupsListCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  backupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderLight,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  backupLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  backupName: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  backupMeta: {
    fontSize: 10,
    color: THEME.colors.textMuted,
    marginTop: 2,
  },
  restoreBtn: {
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  restoreBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.charcoal,
    letterSpacing: 0.6,
  },
  emptyBox: {
    padding: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  loadingBox: {
    padding: 24,
    alignItems: 'center',
  },
});
