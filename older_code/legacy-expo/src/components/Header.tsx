import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showMenuButton?: boolean;
  onMenuPress?: () => void;
  rightActionIcon?: keyof typeof Ionicons.glyphMap;
  rightActionLabel?: string;
  onRightActionPress?: () => void;
}

export function Header({
  title,
  subtitle,
  showMenuButton = true,
  onMenuPress,
  rightActionIcon,
  rightActionLabel,
  onRightActionPress,
}: HeaderProps) {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0);

  return (
    <View style={[styles.container, { paddingTop: topInset, height: 60 + topInset }]}>
      <View style={styles.leftContainer}>
        {showMenuButton && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={onMenuPress}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Open navigation drawer"
          >
            <Ionicons name="menu-outline" size={24} color={THEME.colors.textPrimary} />
          </TouchableOpacity>
        )}

        <View style={styles.titleBox}>
          {subtitle ? <Text style={styles.eyebrow}>{subtitle}</Text> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title || 'NUM CRUNCH'}
          </Text>
        </View>
      </View>

      {/* Right action button */}
      {onRightActionPress && (
        <TouchableOpacity
          style={[styles.rightActionBtn, rightActionLabel ? styles.rightActionBtnWithText : null]}
          onPress={onRightActionPress}
        >
          {rightActionIcon && (
            <Ionicons
              name={rightActionIcon}
              size={18}
              color={rightActionLabel ? THEME.colors.textInverse : THEME.colors.textPrimary}
            />
          )}
          {rightActionLabel && <Text style={styles.rightActionText}>{rightActionLabel}</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 60,
    backgroundColor: THEME.colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconButton: {
    width: 36,
    height: 36,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBox: {
    flex: 1,
  },
  eyebrow: {
    fontSize: THEME.fontSize.eyebrow,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 1,
  },
  title: {
    fontSize: THEME.fontSize.subtitle,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.3,
  },
  rightActionBtn: {
    height: 36,
    minWidth: 36,
    paddingHorizontal: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  rightActionBtnWithText: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.charcoal,
    paddingHorizontal: 12,
  },
  rightActionText: {
    fontSize: THEME.fontSize.caption,
    fontWeight: '700',
    color: THEME.colors.textInverse,
    letterSpacing: 0.5,
  },
});
