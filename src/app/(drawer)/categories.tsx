import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../constants/theme';
import { CategoryRepository } from '../../database/repositories/categoryRepository';
import { Category, CategoryType } from '../../types/category';
import { Header } from '../../components/Header';

export default function CategoriesScreen() {
  const router = useRouter();
  const navigation = useNavigation<any>();

  const [activeTab, setActiveTab] = useState<CategoryType>('expense');
  const [categories, setCategories] = useState<Category[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const items = await CategoryRepository.getAll(activeTab);
      setCategories(items);
    } catch (e) {
      console.error(e);
    }
  }, [activeTab]);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
    }, [loadCategories])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCategories();
    setRefreshing(false);
  };

  const handleCategoryPress = (cat: Category) => {
    Alert.alert(
      cat.name,
      cat.is_system === 1
        ? 'This is a default category. You can edit its name, icon, or color.'
        : 'You can edit or delete this custom category.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Edit',
          onPress: () => router.push(`/modal/category?id=${cat.id}`),
        },
        ...(cat.is_system === 0
          ? [
              {
                text: 'Delete',
                style: 'destructive' as const,
                onPress: () => confirmDelete(cat),
              },
            ]
          : []),
      ]
    );
  };

  const confirmDelete = async (cat: Category) => {
    try {
      await CategoryRepository.delete(cat.id);
      loadCategories();
    } catch (err: any) {
      Alert.alert('Cannot Delete', err.message);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="CATEGORIES"
        subtitle="TAXONOMY & LABELS"
        onMenuPress={() => navigation.openDrawer()}
        rightActionIcon="add"
        rightActionLabel="+ CATEGORY"
        onRightActionPress={() => router.push(`/modal/category?defaultType=${activeTab}`)}
      />

      <View style={styles.container}>
        {/* Type Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'expense' && styles.tabActive]}
            onPress={() => setActiveTab('expense')}
          >
            <Text style={[styles.tabText, activeTab === 'expense' && styles.tabTextActive]}>
              EXPENSE CATEGORIES
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'income' && styles.tabActive]}
            onPress={() => setActiveTab('income')}
          >
            <Text style={[styles.tabText, activeTab === 'income' && styles.tabTextActive]}>
              INCOME CATEGORIES
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={THEME.colors.charcoal}
            />
          }
        >
          <View style={styles.listContainer}>
            {categories.map((cat, idx) => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.catRow, idx === categories.length - 1 && styles.lastRow]}
                onPress={() => handleCategoryPress(cat)}
                activeOpacity={0.7}
              >
                <View style={[styles.iconBox, { backgroundColor: `${cat.color}15` }]}>
                  <Ionicons
                    name={(cat.icon as any) || 'folder-outline'}
                    size={18}
                    color={cat.color || THEME.colors.charcoal}
                  />
                </View>

                <View style={styles.textColumn}>
                  <Text style={styles.catName}>{cat.name}</Text>
                  <Text style={styles.catTag}>
                    {cat.is_system === 1 ? 'SYSTEM DEFAULT' : 'CUSTOM CATEGORY'}
                  </Text>
                </View>

                <Ionicons name="ellipsis-vertical" size={16} color={THEME.colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>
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
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: THEME.spacing.lg,
    marginTop: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: THEME.colors.charcoal,
  },
  tabText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: THEME.colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: THEME.spacing.lg,
    paddingBottom: 40,
  },
  listContainer: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderLight,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textColumn: {
    flex: 1,
  },
  catName: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  catTag: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: THEME.colors.textMuted,
    marginTop: 2,
  },
});
