import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Platform, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { SettingsRepository } from '../database/repositories/settingsRepository';

interface PinLockOverlayProps {
  visible: boolean;
  onUnlocked: () => void;
}

export function PinLockOverlay({ visible, onUnlocked }: PinLockOverlayProps) {
  if (!visible) {
    return null;
  }

  return <PinLockModal onUnlocked={onUnlocked} />;
}

function PinLockModal({ onUnlocked }: { onUnlocked: () => void }) {
  const [pin, setPin] = useState('');
  const [hasPinConfigured, setHasPinConfigured] = useState<boolean | null>(null);
  const [setupStep, setSetupStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    SettingsRepository.hasPin()
      .then((configured) => {
        if (active) {
          setHasPinConfigured(configured);
        }
      })
      .catch(() => {
        if (active) {
          setHasPinConfigured(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const processPin = async (enteredPin: string) => {
    if (hasPinConfigured) {
      // Normal Unlock
      const isValid = await SettingsRepository.verifyPin(enteredPin);
      if (isValid) {
        setPin('');
        onUnlocked();
      } else {
        setErrorMsg('Incorrect PIN. Please try again.');
        setTimeout(() => setPin(''), 400);
      }
    } else {
      // Setup Mode: Step 1 or Step 2
      if (setupStep === 'create') {
        setFirstPin(enteredPin);
        setSetupStep('confirm');
        setPin('');
      } else if (setupStep === 'confirm') {
        if (enteredPin === firstPin) {
          await SettingsRepository.setPin(enteredPin);
          setHasPinConfigured(true);
          setPin('');
          onUnlocked();
        } else {
          setErrorMsg('PINs did not match. Please start over.');
          setSetupStep('create');
          setFirstPin('');
          setTimeout(() => setPin(''), 600);
        }
      }
    }
  };

  const handleKeyPress = (digit: string) => {
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setErrorMsg('');

      if (nextPin.length === 4) {
        processPin(nextPin);
      }
    }
  };

  const handleDelete = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
      setErrorMsg('');
    }
  };

  if (hasPinConfigured === null) {
    return null;
  }

  const title = hasPinConfigured
    ? 'Enter Security PIN'
    : setupStep === 'create'
    ? 'Create App PIN'
    : 'Confirm Your PIN';

  const subtitle = hasPinConfigured
    ? 'Enter your 4-digit PIN to access your finance tracker'
    : setupStep === 'create'
    ? 'Protect your offline financial data with a 4-digit PIN'
    : 'Re-enter your 4-digit PIN to verify';

  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 44;

  return (
    <Modal visible animationType="fade" transparent={false}>
      <View style={[styles.container, { paddingTop: topInset, paddingBottom: 24 }]}>
        <View style={styles.header}>
          <View style={styles.brandIcon}>
            <Ionicons name="lock-closed" size={24} color={THEME.colors.accent} />
          </View>
          <Text style={styles.eyebrow}>OFFLINE SECURITY</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {/* PIN Dots Indicator */}
        <View style={styles.dotsContainer}>
          {[0, 1, 2, 3].map((index) => {
            const filled = index < pin.length;
            return (
              <View
                key={index}
                style={[
                  styles.dot,
                  filled && styles.dotFilled,
                  errorMsg ? styles.dotError : null,
                ]}
              />
            );
          })}
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : <View style={styles.errorPlaceholder} />}

        {/* Custom Numeric Keypad */}
        <View style={styles.keypad}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['clear', '0', 'back'],
          ].map((row, rowIndex) => (
            <View key={rowIndex} style={styles.keypadRow}>
              {row.map((key) => {
                if (key === 'clear') {
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.keyButton, styles.specialKey]}
                      onPress={() => setPin('')}
                      disabled={pin.length === 0}
                    >
                      <Text style={styles.keyTextSmall}>CLEAR</Text>
                    </TouchableOpacity>
                  );
                }
                if (key === 'back') {
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.keyButton, styles.specialKey]}
                      onPress={handleDelete}
                      disabled={pin.length === 0}
                    >
                      <Ionicons name="backspace-outline" size={22} color={THEME.colors.textPrimary} />
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={key}
                    style={styles.keyButton}
                    onPress={() => handleKeyPress(key)}
                  >
                    <Text style={styles.keyNumber}>{key}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: THEME.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: THEME.spacing.xl,
  },
  brandIcon: {
    width: 52,
    height: 52,
    backgroundColor: THEME.colors.accentLight,
    borderWidth: 1,
    borderColor: THEME.colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: THEME.spacing.md,
  },
  eyebrow: {
    fontSize: THEME.fontSize.eyebrow,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    fontSize: THEME.fontSize.title,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: THEME.fontSize.bodySm,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: THEME.spacing.lg,
  },
  dot: {
    width: 16,
    height: 16,
    borderWidth: 1.5,
    borderColor: THEME.colors.borderStrong,
    backgroundColor: THEME.colors.surface,
  },
  dotFilled: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  dotError: {
    borderColor: THEME.colors.expense,
    backgroundColor: THEME.colors.expenseBg,
  },
  errorText: {
    fontSize: THEME.fontSize.bodySm,
    color: THEME.colors.expense,
    fontWeight: '600',
    height: 24,
    marginBottom: THEME.spacing.sm,
  },
  errorPlaceholder: {
    height: 24,
    marginBottom: THEME.spacing.sm,
  },
  keypad: {
    width: '100%',
    maxWidth: 320,
    gap: 10,
    marginTop: THEME.spacing.md,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  keyButton: {
    flex: 1,
    height: 62,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  specialKey: {
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  keyNumber: {
    fontSize: 22,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  keyTextSmall: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.8,
  },
});
