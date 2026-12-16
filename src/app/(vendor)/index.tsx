import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Toast from 'react-native-toast-message';

import { useTheme } from '@/store/ThemeContext';
import { useVendorDashboard } from '@/hooks/vendor/useVendorDashboard';
import { updateProduct, VendorProduct } from '@/services/vendor.service';
import { getImageUrl } from '@/utils/image';

export default function VendorInventoryScreen() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const {
    profile,
    products,
    loading,
    refreshing,
    onRefresh,
    loadData,
  } = useVendorDashboard();

  const [searchQuery, setSearchQuery] = useState('');
  const [localStocks, setLocalStocks] = useState<Record<number, number>>({});
  const [localActive, setLocalActive] = useState<Record<number, boolean>>({});

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const getStock = (p: VendorProduct) =>
    localStocks[p.id] !== undefined ? localStocks[p.id] : (p.stock_quantity ?? 0);

  const isProductActive = (p: VendorProduct) =>
    localActive[p.id] !== undefined
      ? localActive[p.id]
      : ((p as any).is_active ?? p.is_approved ?? true);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const sku = String((p as any).sku || `PY-${p.id}`).toLowerCase();
      return p.name.toLowerCase().includes(q) || sku.includes(q);
    });
  }, [products, searchQuery]);

  const kpis = useMemo(() => {
    const total = products.length;
    const lowStock = products.filter((p) => {
      const s = getStock(p);
      return s > 0 && s <= 5;
    }).length;
    const outOfStock = products.filter((p) => getStock(p) <= 0).length;
    return { total, lowStock, outOfStock };
  }, [products, localStocks]);

  const handleStepStock = async (item: VendorProduct, delta: number) => {
    const current = getStock(item);
    const next = Math.max(0, current + delta);
    if (next === current) return;

    setLocalStocks((prev) => ({ ...prev, [item.id]: next }));
    try {
      await updateProduct(item.id, { stock_quantity: next });
    } catch {
      setLocalStocks((prev) => ({ ...prev, [item.id]: current }));
      Toast.show({ type: 'error', text1: 'Update Failed', text2: 'Could not update stock count.' });
    }
  };

  const handleToggleActive = async (item: VendorProduct, value: boolean) => {
    const prevVal = isProductActive(item);
    setLocalActive((prev) => ({ ...prev, [item.id]: value }));
    try {
      await updateProduct(item.id, { is_active: value });
    } catch {
      setLocalActive((prev) => ({ ...prev, [item.id]: prevVal }));
      Toast.show({ type: 'error', text1: 'Update Failed', text2: 'Could not update product status.' });
    }
  };

  const shopLogoUri = profile?.profile_pic ? getImageUrl(profile.profile_pic) : null;

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* 1. Centered VENDOR PORTAL Pill & Shop Header */}
      <View style={styles.portalPillWrap}>
        <View style={[styles.portalPill, { backgroundColor: isDark ? accentTerracotta + '22' : '#F3ECE2' }]}>
          <Text style={[styles.portalPillText, { color: accentTerracotta }]}>VENDOR PORTAL</Text>
        </View>
      </View>

      <View style={[styles.shopHeader, { borderBottomColor: borderSand }]}>
        <TouchableOpacity
          style={styles.shopHeaderLeft}
          onPress={() => router.push('/(vendor)/profile' as any)}
          activeOpacity={0.85}
        >
          <View style={[styles.shopAvatar, { backgroundColor: cardBg, borderColor: borderSand }]}>
            {shopLogoUri ? (
              <Image source={{ uri: shopLogoUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : (
              <Ionicons name="storefront" size={20} color={accentTerracotta} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.shopNameRow}>
              <Text style={[styles.shopName, { color: textCharcoal }]} numberOfLines={1}>
                {profile?.shop_name || profile?.full_name || 'Ganesh Puja Bhandar'}
              </Text>
              {profile?.is_verified !== false && (
                <Ionicons name="checkmark-circle" size={15} color="#16A34A" />
              )}
            </View>
            <View style={styles.storeStatusRow}>
              <Text style={[styles.storeStatusText, { color: textMuted }]}>Vendor Portal • Store Open</Text>
              <View style={styles.onlineDot} />
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.addProductBtn, { backgroundColor: accentTerracotta }]}
          onPress={() => router.push('/(vendor)/products/new' as any)}
          activeOpacity={0.88}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addProductText}>Add Product</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {/* 2. Search Bar */}
        <View style={[styles.searchBox, { backgroundColor: cardBg, borderColor: borderSand }]}>
          <Ionicons name="search" size={18} color={textMuted} />
          <TextInput
            style={[styles.searchInput, { color: textCharcoal }]}
            placeholder="Search products by name, SKU..."
            placeholderTextColor={textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* 3-Column Stock KPI Strip */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Text style={[styles.kpiLabel, { color: textMuted }]}>Total Products</Text>
            <Text style={[styles.kpiValue, { color: textCharcoal }]}>{kpis.total}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Text style={[styles.kpiLabel, { color: textMuted }]}>Low Stock</Text>
            <Text style={[styles.kpiValue, { color: '#D97706' }]}>{kpis.lowStock}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Text style={[styles.kpiLabel, { color: textMuted }]}>Out of Stock</Text>
            <Text style={[styles.kpiValue, { color: '#C62828' }]}>{kpis.outOfStock}</Text>
          </View>
        </View>

        {/* 3. Product Inventory Cards */}
        {loading && products.length === 0 ? (
          <ActivityIndicator color={accentTerracotta} size="large" style={{ marginTop: 40 }} />
        ) : filteredProducts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <MaterialCommunityIcons name="package-variant-closed" size={44} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textCharcoal }]}>No products found</Text>
            <Text style={[styles.emptySub, { color: textMuted }]}>
              Tap &quot;+ Add Product&quot; to list your Samagri items.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredProducts.map((item) => {
              const stock = getStock(item);
              const active = isProductActive(item);
              const imgUri = item.image ? getImageUrl(item.image) : null;
              const sku = (item as any).sku || `PY-${item.id}`;
              const categoryName = (item as any).category_name || 'Puja Essentials';

              const stockColor = stock <= 0 ? '#C62828' : stock <= 5 ? '#D97706' : '#16A34A';
              const stockLabel =
                stock <= 0
                  ? '● Out of Stock'
                  : stock <= 5
                  ? `▲ ${stock} Low Stock`
                  : `● ${stock} in Stock`;

              return (
                <View key={item.id} style={[styles.productCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
                  {/* Top Row */}
                  <View style={styles.productTopRow}>
                    <View style={[styles.thumbBox, { backgroundColor: bgPaper, borderColor: borderSand }]}>
                      {imgUri ? (
                        <Image source={{ uri: imgUri }} style={styles.thumbImg} contentFit="cover" />
                      ) : (
                        <MaterialCommunityIcons name="image-off-outline" size={24} color={textMuted} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.productTitle, { color: textCharcoal }]} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text style={[styles.productMeta, { color: textMuted }]}>SKU: {sku}</Text>
                      <Text style={[styles.productMeta, { color: textMuted }]}>Category: {categoryName}</Text>
                    </View>
                  </View>

                  {/* Middle Row */}
                  <View style={styles.productMiddleRow}>
                    <Text style={[styles.productPrice, { color: textCharcoal }]}>
                      NPR {Number(item.price).toLocaleString()}
                    </Text>
                    <Text style={[styles.stockBadgeText, { color: stockColor }]}>{stockLabel}</Text>
                  </View>

                  <View style={[styles.cardDivider, { backgroundColor: borderSand }]} />

                  {/* Bottom Row */}
                  <View style={styles.productBottomRow}>
                    <View style={styles.activeToggleWrap}>
                      <Switch
                        value={active}
                        onValueChange={(val) => handleToggleActive(item, val)}
                        trackColor={{ false: '#D1D5DB', true: '#16A34A' }}
                        thumbColor="#FFFFFF"
                      />
                      <Text style={[styles.activeLabel, { color: textCharcoal }]}>Active</Text>
                    </View>

                    <View style={styles.bottomActions}>
                      <TouchableOpacity
                        style={[styles.pencilBtn, { borderColor: borderSand }]}
                        onPress={() =>
                          router.push({ pathname: '/(vendor)/products/[id]' as any, params: { id: item.id } })
                        }
                      >
                        <Ionicons name="pencil-outline" size={15} color={textMuted} />
                      </TouchableOpacity>

                      <View style={[styles.stepperBox, { backgroundColor: bgPaper, borderColor: borderSand }]}>
                        <TouchableOpacity style={styles.stepperBtn} onPress={() => handleStepStock(item, -1)}>
                          <Ionicons name="remove" size={14} color={textCharcoal} />
                        </TouchableOpacity>
                        <Text style={[styles.stepperValue, { color: textCharcoal }]}>{stock}</Text>
                        <TouchableOpacity style={styles.stepperBtn} onPress={() => handleStepStock(item, 1)}>
                          <Ionicons name="add" size={14} color={textCharcoal} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  portalPillWrap: { alignItems: 'center', paddingTop: 6, paddingBottom: 6 },
  portalPill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  portalPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  shopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  shopHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  shopAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shopNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  shopName: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  storeStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  storeStatusText: { fontSize: 11.5, fontWeight: '500' },
  onlineDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#16A34A' },
  addProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addProductText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 100 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '500' },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  kpiCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  kpiLabel: { fontSize: 11, fontWeight: '600' },
  kpiValue: { fontSize: 20, fontWeight: '900', marginTop: 4 },
  productCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  productTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumbBox: {
    width: 66,
    height: 66,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  productTitle: { fontSize: 14.5, fontWeight: '800' },
  productMeta: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  productMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  productPrice: { fontSize: 15, fontWeight: '800' },
  stockBadgeText: { fontSize: 12, fontWeight: '700' },
  cardDivider: { height: 1, marginVertical: 10 },
  productBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeToggleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeLabel: { fontSize: 13, fontWeight: '600' },
  bottomActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pencilBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 4,
    height: 32,
  },
  stepperBtn: { width: 26, height: 28, alignItems: 'center', justifyContent: 'center' },
  stepperValue: { paddingHorizontal: 8, fontSize: 13, fontWeight: '800' },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center' },
});
