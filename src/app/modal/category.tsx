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
import { CategoryRepository } from '../../database/repositories/categoryRepository';
import { CategoryType } from '../../types/category';

const ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  'cart-outline',
  'home-outline',
  'flash-outline',
  'car-outline',
  'restaurant-outline',
  'bag-handle-outline',
  'medkit-outline',
  'laptop-outline',
  'film-outline',
  'cash-outline',
  'briefcase-outline',
  'trending-up-outline',
  'storefront-outline',
  'gift-outline',
  'wallet-outline',
  'fitness-outline',
  'airplane-outline',
  'school-outline',
  'cafe-outline',
  'folder-outline',
];

const COLORS = [
  '#3B82F6',
  '#8B5CF6',
  '#D97706',
  '#0284C7',
  '#EA580C',
  '#EC4899',
  '#E11D48',
  '#475569',
  '#7C3AED',
  '#16A34A',
  '#0D9488',
  '#059669',
  '#2563EB',
  '#171918',
];

export default function CategoryModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; defaultType?: string }>();
  const isEditing = Boolean(params.id);

  const [name, setName] = useState('');
  const [type, setType] = useState<CategoryType>(
    (params.defaultType as CategoryType) || 'expense'
  );
  const [icon, setIcon] = useState<string>(ICONS[0]);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    if (params.id) {
      CategoryRepository.getById(params.id)
        .then((cat) => {
          if (!active || !cat) return;
          setName(cat.name);
          setType(cat.type);
          setIcon(cat.icon || ICONS[0]);
          setColor(cat.color || COLORS[0]);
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
      setErrorMessage('Please enter a category name.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && params.id) {
        await CategoryRepository.update({
          id: params.id,
          name,
          icon,
          color,
        });
      } else {
        await CategoryRepository.create({
          name,
          type,
          icon,
          color,
        });
      }
      router.back();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save category.');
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
          <Text style={styles.modalTitle}>{isEditing ? 'EDIT CATEGORY' : 'NEW CATEGORY'}</Text>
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

          {/* Type Selector (only when adding new) */}
          {!isEditing && (
            <View style={styles.typeSelector}>
              {(['expense', 'income'] as const).map((t) => {
                const active = type === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typeBtn, active && styles.typeBtnActive]}
                    onPress={() => setType(t)}
                  >
                    <Text style={[styles.typeBtnText, active && styles.typeBtnTextActive]}>
                      {t.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Category Name */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>CATEGORY NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Gym & Fitness, Coffee, Books"
              placeholderTextColor={THEME.colors.textMuted}
              value={name}
              onChangeText={setName}
              autoFocus={!isEditing}
            />
          </View>

          {/* Color Palette */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>CATEGORY COLOR</Text>
            <View style={styles.colorsGrid}>
              {COLORS.map((c) => {
                const selected = color === c;
                return (
                  <TouchableOpacity
                    key={c}
                    style={[styles.colorSquare, { backgroundColor: c }, selected && styles.colorActive]}
                    onPress={() => setColor(c)}
                  >
                    {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Icon Selector */}
          <View style={styles.sectionCard}>
            <Text style={styles.fieldLabel}>CHOOSE ICON</Text>
            <View style={styles.iconsGrid}>
              {ICONS.map((item) => {
                const selected = icon === item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[
                      styles.iconBox,
                      selected && { backgroundColor: THEME.colors.charcoal },
                    ]}
                    onPress={() => setIcon(item)}
                  >
                    <Ionicons
                      name={item}
                      size={20}
                      color={selected ? '#FFFFFF' : THEME.colors.textPrimary}
                    />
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
  colorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorSquare: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorActive: {
    borderWidth: 2,
    borderColor: THEME.colors.charcoal,
  },
  iconsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
