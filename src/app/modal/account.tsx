import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { AccountRepository } from '../../database/repositories/accountRepository';
import { AccountType } from '../../types/account';
import { rupeesToPaise } from '../../utils/currency';

const SWATCH_COLORS = [
  '#564CE0', // Accent violet
  '#156542', // Mint emerald
  '#0284C7', // Sky blue
  '#D97706', // Amber gold
  '#E11D48', // Rose
  '#171918', // Charcoal
  '#7C3AED', // Purple
  '#475569', // Slate
];

const ACCOUNT_TYPES: { type: AccountType; label: string }[] = [
  { type: 'bank', label: 'Bank' },
  { type: 'cash', label: 'Cash' },
  { type: 'savings', label: 'Savings' },
  { type: 'credit', label: 'Credit' },
  { type: 'investment', label: 'Investment' },
];

export default function AccountModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const isEditing = Boolean(params.id);

  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [openingBalanceStr, setOpeningBalanceStr] = useState('0.00');
  const [color, setColor] = useState(SWATCH_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    if (params.id) {
      AccountRepository.getById(params.id)
        .then((acc) => {
          if (!active || !acc) return;
          setName(acc.name);
          setType(acc.type);
          setOpeningBalanceStr((acc.opening_balance_paise / 100).toFixed(2));
          setColor(acc.color || SWATCH_COLORS[0]);
        })
        .catch((e: any) => {
          if (active) setErrorMessage(e.message);
        });
    }
    return () => {
      active = false;
    };
  }, [params.id]);

  const handleSave = async () => {
    setErrorMessage('');
    if (!name.trim()) {
      setErrorMessage('Please enter an account name.');
      return;
    }

    const openingPaise = rupeesToPaise(openingBalanceStr);

    setSaving(true);
    try {
      if (isEditing && params.id) {
        await AccountRepository.update({
          id: params.id,
          name,
          type,
          opening_balance_paise: openingPaise,
          color,
        });
      } else {
        await AccountRepository.create({
          name,
          type,
          opening_balance_paise: openingPaise,
          color,
        });
      }
      router.back();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save account.');
    } finally {
      setSaving(false);
    }
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0);

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <View style={[styles.topBar, { paddingTop: topInset, height: 56 + topInset }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={THEME.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>{isEditing ? 'EDIT ACCOUNT' : 'ADD ACCOUNT'}</Text>
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.btnDisabled]}
          >
            <Text style={styles.saveBtnText}>{saving ? 'SAVING...' : 'SAVE'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={THEME.colors.expense} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Account Name */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>ACCOUNT NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. HDFC Salary, Cash Wallet, Zerodha"
              placeholderTextColor={THEME.colors.textMuted}
              value={name}
              onChangeText={setName}
              autoFocus={!isEditing}
            />
          </View>

          {/* Account Type */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>ACCOUNT TYPE</Text>
            <View style={styles.typesGrid}>
              {ACCOUNT_TYPES.map((item) => {
                const selected = type === item.type;
                return (
                  <TouchableOpacity
                    key={item.type}
                    style={[styles.typeChip, selected && styles.typeChipActive]}
                    onPress={() => setType(item.type)}
                  >
                    <Text style={[styles.typeChipText, selected && styles.typeChipTextActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Opening Balance */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>OPENING BALANCE (₹)</Text>
            <Text style={styles.helperText}>
              Initial balance before tracking new income or expenses.
            </Text>
            <View style={styles.amountInputRow}>
              <Text style={styles.currencyPrefix}>₹</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="decimal-pad"
                value={openingBalanceStr}
                onChangeText={setOpeningBalanceStr}
                placeholder="0.00"
              />
            </View>
          </View>

          {/* Color Swatches */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>COLOR IDENTIFIER</Text>
            <View style={styles.swatchRow}>
              {SWATCH_COLORS.map((c) => {
                const selected = color === c;
                return (
                  <TouchableOpacity
                    key={c}
                    style={[styles.swatch, { backgroundColor: c }, selected && styles.swatchActive]}
                    onPress={() => setColor(c)}
                  >
                    {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  topBar: {
    height: 56,
    backgroundColor: THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: THEME.colors.textPrimary,
  },
  saveBtn: {
    backgroundColor: THEME.colors.charcoal,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: THEME.spacing.lg,
    paddingBottom: 40,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.expenseBg,
    borderColor: THEME.colors.expenseBorder,
    borderWidth: 1,
    padding: 10,
    marginBottom: THEME.spacing.md,
  },
  errorText: {
    fontSize: 12,
    color: THEME.colors.expense,
    fontWeight: '600',
    flex: 1,
  },
  sectionCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  subFieldLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: THEME.colors.textSecondary,
    marginBottom: 4,
  },
  helperText: {
    fontSize: 11,
    color: THEME.colors.textMuted,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: THEME.colors.textPrimary,
  },
  typesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  typeChipActive: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  typeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.5,
  },
  typeChipTextActive: {
    color: '#FFFFFF',
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
  },
  currencyPrefix: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: 8,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  swatch: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: {
    borderWidth: 2,
    borderColor: THEME.colors.charcoal,
  },
});
