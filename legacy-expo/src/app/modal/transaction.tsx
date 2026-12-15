import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  type ScrollViewInstance,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { AccountRepository } from '../../database/repositories/accountRepository';
import { CategoryRepository } from '../../database/repositories/categoryRepository';
import { TransactionRepository } from '../../database/repositories/transactionRepository';
import { AccountWithBalance } from '../../types/account';
import { Category } from '../../types/category';
import { TransactionType } from '../../types/transaction';
import { formatPaise, isValidMoneyInput, rupeesToPaise } from '../../utils/currency';
import { getTodayString } from '../../utils/date';

export default function TransactionModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; initialType?: string; initialAccountId?: string; initialAmount?: string; initialDate?: string; initialNote?: string }>();

  const isEditing = Boolean(params.id);

  const [type, setType] = useState<TransactionType>(
    (params.initialType as TransactionType) || 'expense'
  );
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState(params.initialAccountId || '');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [dateStr, setDateStr] = useState(getTodayString());
  const [note, setNote] = useState('');
  const [expensePurpose, setExpensePurpose] = useState<'myself' | 'others' | 'shared'>('myself');
  const [peopleCount, setPeopleCount] = useState('2');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const focusScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldRevealBottomRef = useRef(false);

  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const keyboardSubscription = Keyboard.addListener('keyboardDidShow', () => {
      if (!shouldRevealBottomRef.current) return;
      if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
      focusScrollTimer.current = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => {
      keyboardSubscription.remove();
      if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
    };
  }, []);

  const revealLowerFields = () => {
    if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
    focusScrollTimer.current = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300);
  };

  const loadData = useCallback(async () => {
    try {
      const [accs, cats] = await Promise.all([
        AccountRepository.getAllWithBalances(),
        CategoryRepository.getAll(),
      ]);

      setAccounts(accs);
      setCategories(cats);

      if (!isEditing) {
        if (params.initialAmount) setAmountStr(params.initialAmount);
        if (params.initialDate) setDateStr(params.initialDate);
        if (params.initialNote) setNote(params.initialNote);
      }

      if (!isEditing && accs.length > 0 && !params.initialAccountId) {
        setAccountId(accs[0].id);
        if (accs.length > 1) {
          setToAccountId(accs[1].id);
        }
      }

      // If editing existing transaction, load its details
      if (params.id) {
        const tx = await TransactionRepository.getById(params.id);
        if (tx) {
          setType(tx.type);
          setAmountStr((tx.amount_paise / 100).toFixed(2));
          setAccountId(tx.account_id);
          setToAccountId(tx.to_account_id || '');
          setCategoryId(tx.category_id);
          setDateStr(tx.date);
          setNote(tx.note || '');
          setExpensePurpose(tx.expense_purpose || 'myself');
          setPeopleCount(String(tx.people_count || 2));
        }
      }
    } catch (err: any) {
      setErrorMessage(err.message);
    }
  }, [isEditing, params.id, params.initialAccountId, params.initialAmount, params.initialDate, params.initialNote]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const handleSave = async () => {
    setErrorMessage('');
    if (!isValidMoneyInput(amountStr)) {
      setErrorMessage('Please enter a valid amount greater than 0.');
      return;
    }

    const amountPaise = rupeesToPaise(amountStr);
    if (amountPaise <= 0) {
      setErrorMessage('Amount must be positive.');
      return;
    }

    if (!accountId) {
      setErrorMessage('Please select an account.');
      return;
    }

    if (type === 'transfer') {
      if (!toAccountId) {
        setErrorMessage('Please select a destination account for the transfer.');
        return;
      }
      if (accountId === toAccountId) {
        setErrorMessage('Source and destination accounts must be different.');
        return;
      }
    }

    if (type === 'expense' && expensePurpose === 'shared' && (!/^\d+$/.test(peopleCount) || Number(peopleCount) < 2)) {
      setErrorMessage('Enter a valid people count of at least 2.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && params.id) {
        await TransactionRepository.update({
          id: params.id,
          type,
          amount_paise: amountPaise,
          account_id: accountId,
          to_account_id: type === 'transfer' ? toAccountId : null,
          category_id: type === 'transfer' ? null : categoryId,
          date: dateStr,
          note,
          expense_purpose: type === 'expense' ? expensePurpose : null,
          people_count: type === 'expense' && expensePurpose === 'shared' ? Number(peopleCount) : null,
        });
      } else {
        await TransactionRepository.create({
          type,
          amount_paise: amountPaise,
          account_id: accountId,
          to_account_id: type === 'transfer' ? toAccountId : null,
          category_id: type === 'transfer' ? null : categoryId,
          date: dateStr,
          note,
          expense_purpose: type === 'expense' ? expensePurpose : null,
          people_count: type === 'expense' && expensePurpose === 'shared' ? Number(peopleCount) : null,
        });
      }
      router.back();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const filteredCategories = categories.filter((c) =>
    type === 'expense' ? c.type === 'expense' : c.type === 'income'
  );

  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0);

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.container}>
        {/* Modal Top Bar */}
        <View style={[styles.topBar, { paddingTop: topInset, height: 56 + topInset }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={THEME.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>
            {isEditing ? 'EDIT TRANSACTION' : 'RECORD TRANSACTION'}
          </Text>
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.btnDisabled]}
          >
            <Text style={styles.saveBtnText}>{saving ? 'SAVING...' : 'SAVE'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView ref={scrollRef} style={styles.scrollArea} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={THEME.colors.expense} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Type Segmented Control */}
          <View style={styles.typeSelector}>
            {(['expense', 'income', 'transfer'] as const).map((t) => {
              const active = type === t;
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeBtn, active && styles.typeBtnActive]}
                  onPress={() => {
                    setType(t);
                    setCategoryId(null);
                    if (t !== 'expense') { setExpensePurpose('myself'); setPeopleCount('2'); }
                  }}
                >
                  <Text style={[styles.typeBtnText, active && styles.typeBtnTextActive]}>
                    {t.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Amount Input */}
          <View style={styles.amountCard}>
            <Text style={styles.fieldLabel}>AMOUNT (₹)</Text>
            <View style={styles.amountInputRow}>
              <Text style={styles.currencySymbol}>₹</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={THEME.colors.textMuted}
                value={amountStr}
                onChangeText={setAmountStr}
                autoFocus={!isEditing}
              />
            </View>
          </View>

          {/* Accounts Section */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>
              {type === 'transfer' ? 'FROM ACCOUNT (SOURCE)' : 'ACCOUNT'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
              {accounts.map((acc) => {
                const selected = accountId === acc.id;
                return (
                  <TouchableOpacity
                    key={acc.id}
                    style={[styles.chip, selected && styles.chipActive]}
                    onPress={() => setAccountId(acc.id)}
                  >
                    <View style={[styles.chipDot, { backgroundColor: acc.color }]} />
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {acc.name} ({formatPaise(acc.current_balance_paise)})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {type === 'transfer' && (
              <View style={styles.toAccountSection}>
                <Text style={styles.fieldLabel}>TO ACCOUNT (DESTINATION)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
                  {accounts.map((acc) => {
                    const selected = toAccountId === acc.id;
                    const isSame = accountId === acc.id;
                    return (
                      <TouchableOpacity
                        key={acc.id}
                        disabled={isSame}
                        style={[
                          styles.chip,
                          selected && styles.chipActive,
                          isSame && styles.chipDisabled,
                        ]}
                        onPress={() => setToAccountId(acc.id)}
                      >
                        <View style={[styles.chipDot, { backgroundColor: acc.color }]} />
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextActive,
                            isSame && styles.chipTextDisabled,
                          ]}
                        >
                          {acc.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>

          {/* Category Selector (for Income & Expense) */}
          {type !== 'transfer' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.fieldLabel}>CATEGORY</Text>
                <TouchableOpacity onPress={() => router.push('/categories')}>
                  <Text style={styles.manageLink}>+ Custom Category</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.categoriesGrid}>
                {filteredCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.catItem, selected && styles.catItemActive]}
                      onPress={() => setCategoryId(selected ? null : cat.id)}
                    >
                      <Ionicons
                        name={(cat.icon as any) || 'folder-outline'}
                        size={16}
                        color={selected ? THEME.colors.textInverse : cat.color || THEME.colors.textPrimary}
                      />
                      <Text style={[styles.catItemText, selected && styles.catItemTextActive]}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {type === 'expense' && (
            <View style={styles.sectionCard}>
              <Text style={styles.fieldLabel}>SPENT FOR</Text>
              <View style={styles.purposeRow}>
                {(['myself', 'others', 'shared'] as const).map((purpose) => (
                  <TouchableOpacity key={purpose} style={[styles.purposeButton, expensePurpose === purpose && styles.purposeButtonActive]} onPress={() => setExpensePurpose(purpose)}>
                    <Text style={[styles.purposeText, expensePurpose === purpose && styles.purposeTextActive]}>{purpose === 'myself' ? 'Myself' : purpose === 'others' ? 'Others' : 'Shared'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {expensePurpose === 'shared' && <>
                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>PEOPLE INCLUDING YOU</Text>
                <TextInput style={styles.dateInput} value={peopleCount} onChangeText={setPeopleCount} keyboardType="number-pad" placeholder="2" />
              </>}
            </View>
          )}

          {/* Date Selector */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>DATE (YYYY-MM-DD)</Text>
            <View style={styles.dateRow}>
              <TextInput
                style={styles.dateInput}
                value={dateStr}
                onChangeText={setDateStr}
                placeholder="YYYY-MM-DD"
                onFocus={() => { shouldRevealBottomRef.current = true; revealLowerFields(); }}
                onBlur={() => { shouldRevealBottomRef.current = false; }}
              />
              <TouchableOpacity
                style={[styles.quickDateBtn, dateStr === getTodayString() && styles.quickDateBtnActive]}
                onPress={() => setDateStr(getTodayString())}
              >
                <Text style={[styles.quickDateText, dateStr === getTodayString() && styles.quickDateTextActive]}>Today</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Note Input */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>NOTE / DESCRIPTION (OPTIONAL)</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="e.g. Grocery store, electricity bill, bonus"
              placeholderTextColor={THEME.colors.textMuted}
              value={note}
              onChangeText={setNote}
              maxLength={120}
              multiline
              onFocus={() => { shouldRevealBottomRef.current = true; revealLowerFields(); }}
              onBlur={() => { shouldRevealBottomRef.current = false; }}
              textAlignVertical="top"
            />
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
    paddingBottom: 48,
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
  typeSelector: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 2,
    marginBottom: THEME.spacing.md,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  typeBtnActive: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  typeBtnText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: THEME.colors.textSecondary,
  },
  typeBtnTextActive: {
    color: THEME.colors.textPrimary,
  },
  amountCard: {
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
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currencySymbol: {
    fontSize: 32,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: 2,
  },
  sectionCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  manageLink: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.accent,
  },
  chipsScroll: {
    flexDirection: 'row',
    marginTop: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  chipDisabled: {
    opacity: 0.4,
  },
  chipDot: {
    width: 8,
    height: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipTextDisabled: {
    color: THEME.colors.textMuted,
  },
  toAccountSection: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
    paddingTop: 12,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  catItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  catItemActive: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  catItemText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  catItemTextActive: {
    color: '#FFFFFF',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: THEME.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  quickDateBtn: {
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surfaceSubtle,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  quickDateBtnActive: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
  },
  quickDateText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  quickDateTextActive: { color: '#FFFFFF' },
  purposeRow: { flexDirection: 'row', gap: 8 },
  purposeButton: { flex: 1, minHeight: 40, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.colors.border, backgroundColor: THEME.colors.surfaceSubtle },
  purposeButtonActive: { backgroundColor: THEME.colors.charcoal, borderColor: THEME.colors.charcoal },
  purposeText: { fontSize: 11, fontWeight: '700', color: THEME.colors.textPrimary },
  purposeTextActive: { color: '#FFFFFF' },
  noteInput: {
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: THEME.colors.textPrimary,
    marginTop: 4,
    minHeight: 72,
  },
});
