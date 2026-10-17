import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, StatusBar, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import { THEME } from '../constants/theme';

interface NavItem {
  name: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', route: '/', icon: 'grid-outline', label: 'Dashboard' },
  { name: 'Transactions', route: '/transactions', icon: 'receipt-outline', label: 'Transactions' },
  { name: 'Accounts', route: '/accounts', icon: 'wallet-outline', label: 'Accounts' },
  { name: 'Categories', route: '/categories', icon: 'pricetags-outline', label: 'Categories' },
  { name: 'Reports', route: '/reports', icon: 'bar-chart-outline', label: 'Reports & PDF' },
  { name: 'Backup', route: '/backup', icon: 'save-outline', label: 'Backup & Restore' },
  { name: 'Settings', route: '/settings', icon: 'shield-checkmark-outline', label: 'PIN & Security' },
];

export function CustomDrawerContent(props: any) {
  const router = useRouter();
  const currentPath = usePathname();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0);

  const handleNavigate = (route: string) => {
    props.navigation?.closeDrawer?.();
    router.push(route as any);
  };

  return (
    <View style={styles.container}>
      {/* Brand Header */}
      <View style={[styles.header, { paddingTop: topInset + 16 }]}>
        <Image
          source={require('../../assets/images/num-crunch.png')}
          style={styles.brandLogo}
          resizeMode="contain"
        />
        <Text style={styles.brandTitle}>NUM CRUNCH</Text>
        <Text style={styles.brandSubtitle}>OFFLINE PERSONAL TRACKER</Text>
      </View>

      <ScrollView style={styles.navSection} contentContainerStyle={styles.navContent}>
        <Text style={styles.sectionEyebrow}>NAVIGATION</Text>

        {NAV_ITEMS.map((item) => {
          const isActive =
            item.route === '/'
              ? currentPath === '/' || currentPath === '' || currentPath === '/index'
              : currentPath.startsWith(item.route);

          return (
            <TouchableOpacity
              key={item.route}
              style={[styles.navItem, isActive && styles.navItemActive]}
              onPress={() => handleNavigate(item.route)}
              activeOpacity={0.7}
            >
              <View style={[styles.navIconBox, isActive && styles.navIconBoxActive]}>
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={isActive ? THEME.colors.textInverse : THEME.colors.textSecondary}
                />
              </View>
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{item.label}</Text>
              {isActive && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Footer Info */}
      <View style={styles.footer}>
        <View style={styles.offlinePill}>
          <View style={styles.greenDot} />
          <Text style={styles.offlineText}>Offline · Local SQLite</Text>
        </View>
        <Text style={styles.versionText}>Personal Finance Tracker V1</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  header: {
    paddingHorizontal: THEME.spacing.xl,
    paddingTop: 54,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  brandLogo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: THEME.colors.textPrimary,
  },
  brandSubtitle: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: THEME.colors.textMuted,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  navSection: {
    flex: 1,
  },
  navContent: {
    paddingVertical: THEME.spacing.lg,
    paddingHorizontal: THEME.spacing.md,
  },
  sectionEyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: THEME.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    marginBottom: 3,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navItemActive: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.border,
  },
  navIconBox: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  navIconBoxActive: {
    backgroundColor: THEME.colors.charcoal,
  },
  navLabel: {
    flex: 1,
    fontSize: THEME.fontSize.body,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  navLabelActive: {
    color: THEME.colors.textPrimary,
    fontWeight: '700',
  },
  activeIndicator: {
    width: 4,
    height: 16,
    backgroundColor: THEME.colors.accent,
  },
  footer: {
    padding: THEME.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  offlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.income,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  versionText: {
    fontSize: 10,
    color: THEME.colors.textMuted,
  },
});
