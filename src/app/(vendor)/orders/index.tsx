import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';

import { useTheme } from '@/store/ThemeContext';
import { listVendorOrders, updateOrderStatus, VendorOrder } from '@/services/vendor.service';

type OrderFilter = 'NEW' | 'PACKING' | 'SHIPPED' | 'COMPLETED';

export default function VendorOrdersScreen() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<OrderFilter>('NEW');
  const [searchQuery, setSearchQuery] = useState('');
  const [localStatusOverrides, setLocalStatusOverrides] = useState<Record<number, string>>({});

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  const load = useCallback(async () => {
    try {
      const res = await listVendorOrders();
      const data = res.data?.results || res.data?.orders || res.data?.data || res.data;
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const getEffectiveStatus = (order: VendorOrder) =>
    (localStatusOverrides[order.id] || order.status || 'PENDING').toUpperCase();

  const classifyBucket = (status: string): OrderFilter => {
    if (status === 'SHIPPED') return 'SHIPPED';
    if (status === 'DELIVERED' || status === 'COMPLETED') return 'COMPLETED';
    if (status === 'PACKING' || status === 'PROCESSING') return 'PACKING';
    return 'NEW';
  };

  const counts = useMemo(() => {
    let newCount = 0;
    let packingCount = 0;
    orders.forEach((o) => {
      const b = classifyBucket(getEffectiveStatus(o));
      if (b === 'NEW') newCount += 1;
      if (b === 'PACKING') packingCount += 1;
    });
    return { newCount, packingCount };
  }, [orders, localStatusOverrides]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const st = getEffectiveStatus(o);
      if (st === 'CANCELLED') return false;
      if (classifyBucket(st) !== filter) return false;
      if (!q) return true;
      return (
        String(o.id).includes(q) ||
        (o.customer_name || '').toLowerCase().includes(q) ||
        (o.city || '').toLowerCase().includes(q)
      );
    });
  }, [orders, filter, searchQuery, localStatusOverrides]);

  const handleAcceptOrder = (order: VendorOrder) => {
    setLocalStatusOverrides((prev) => ({ ...prev, [order.id]: 'PACKING' }));
    Toast.show({ type: 'success', text1: `Order #PY-${order.id}`, text2: 'Moved to Packing.' });
  };

  const handleRejectOrder = (order: VendorOrder) => {
    setLocalStatusOverrides((prev) => ({ ...prev, [order.id]: 'CANCELLED' }));
    Toast.show({ type: 'info', text1: `Order #PY-${order.id}`, text2: 'Order rejected.' });
  };

  const handleMarkShipped = async (order: VendorOrder) => {
    setLocalStatusOverrides((prev) => ({ ...prev, [order.id]: 'SHIPPED' }));
    try {
      await updateOrderStatus(order.id, 'SHIPPED');
      Toast.show({ type: 'success', text1: `Order #PY-${order.id}`, text2: 'Marked as ready for pickup / shipped.' });
    } catch {
      Toast.show({ type: 'error', text1: 'Update Failed', text2: 'Could not update order status.' });
    }
  };

  const FILTER_PILLS: { key: OrderFilter; label: string }[] = [
    { key: 'NEW', label: `New (${counts.newCount})` },
    { key: 'PACKING', label: `Packing (${counts.packingCount})` },
    { key: 'SHIPPED', label: 'Shipped' },
    { key: 'COMPLETED', label: 'Completed' },
  ];

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* 1. Centered VENDOR PORTAL Pill & Header */}
      <View style={styles.portalPillWrap}>
        <View style={[styles.portalPill, { backgroundColor: isDark ? accentTerracotta + '22' : '#F3ECE2' }]}>
          <Text style={[styles.portalPillText, { color: accentTerracotta }]}>VENDOR PORTAL</Text>
        </View>
      </View>

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={textCharcoal} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: textCharcoal }]}>Samagri Orders</Text>
          <Text style={[styles.headerSubtitle, { color: textMuted }]}>Manage Customer Orders</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={{ paddingHorizontal: 18 }}>
        <View style={[styles.searchBox, { backgroundColor: cardBg, borderColor: borderSand }]}>
          <Ionicons name="search" size={18} color={textMuted} />
          <TextInput
            style={[styles.searchInput, { color: textCharcoal }]}
            placeholder="Search Order ID or Customer..."
            placeholderTextColor={textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {/* Horizontal Filter Pills */}
      <View style={{ marginBottom: 8 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTER_PILLS.map((pill) => {
            const active = filter === pill.key;
            return (
              <TouchableOpacity
                key={pill.key}
                onPress={() => setFilter(pill.key)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? accentTerracotta : cardBg,
                    borderColor: active ? accentTerracotta : borderSand,
                  },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.filterPillText, { color: active ? '#FFFFFF' : textMuted }]}>
                  {pill.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 2. Actionable Order Cards */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {loading && orders.length === 0 ? (
          <ActivityIndicator color={accentTerracotta} size="large" style={{ marginTop: 40 }} />
        ) : filteredOrders.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Ionicons name="receipt-outline" size={44} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textCharcoal }]}>No orders in {filter.toLowerCase()}</Text>
            <Text style={[styles.emptySub, { color: textMuted }]}>
              Pull down to refresh or switch order status tabs.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredOrders.map((order) => {
              const effectiveStatus = getEffectiveStatus(order);
              const bucket = classifyBucket(effectiveStatus);
              const badgeLabel =
                bucket === 'NEW'
                  ? 'NEW ORDER'
                  : bucket === 'PACKING'
                  ? 'PACKING'
                  : effectiveStatus;
              const badgeColor = bucket === 'NEW' ? '#D97706' : bucket === 'PACKING' ? '#B45309' : '#16A34A';

              return (
                <TouchableOpacity
                  key={order.id}
                  activeOpacity={0.92}
                  onPress={() => router.push({ pathname: '/(vendor)/orders/[id]' as any, params: { id: order.id } })}
                  style={[styles.orderCard, { backgroundColor: cardBg, borderColor: borderSand }]}
                >
                  {/* Header Row */}
                  <View style={styles.orderHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.orderIdText, { color: textCharcoal }]}>Order #PY-{order.id}</Text>
                      <Text style={[styles.customerMeta, { color: textMuted }]}>
                        {order.customer_name || 'Customer'} • {order.city || 'Kathmandu'}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: badgeColor + '22' }]}>
                      <Text style={[styles.statusPillText, { color: badgeColor }]}>{badgeLabel}</Text>
                    </View>
                  </View>

                  {/* Item List Box */}
                  <View style={[styles.itemsBox, { backgroundColor: bgPaper }]}>
                    {(order.items || []).length > 0 ? (
                      order.items.map((it, idx) => (
                        <Text key={idx} style={[styles.itemLine, { color: textCharcoal }]} numberOfLines={1}>
                          • {it.quantity}x {it.item_name}
                        </Text>
                      ))
                    ) : (
                      <Text style={[styles.itemLine, { color: textMuted }]}>• Samagri Order Items</Text>
                    )}
                  </View>

                  {/* Price & Delivery Row */}
                  <View style={styles.priceDeliveryRow}>
                    <Text style={[styles.orderTotal, { color: textCharcoal }]}>
                      NPR {Number(order.total_amount || 0).toLocaleString()}
                    </Text>
                    <Text style={[styles.deliveryText, { color: textMuted }]}>
                      Delivery: Standard Home Delivery
                    </Text>
                  </View>

                  {/* Action Footer */}
                  {bucket === 'NEW' && (
                    <View style={styles.newActionRow}>
                      <TouchableOpacity
                        style={[styles.rejectBtn, { borderColor: borderSand }]}
                        onPress={() => handleRejectOrder(order)}
                      >
                        <Text style={[styles.rejectBtnText, { color: textCharcoal }]}>Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.acceptBtn, { backgroundColor: accentTerracotta }]}
                        onPress={() => handleAcceptOrder(order)}
                      >
                        <Text style={styles.acceptBtnText}>Accept & Prepare Order</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {bucket === 'PACKING' && (
                    <TouchableOpacity
                      style={[styles.pickupBtn, { borderColor: accentTerracotta }]}
                      onPress={() => handleMarkShipped(order)}
                    >
                      <Text style={[styles.pickupBtnText, { color: accentTerracotta }]}>
                        Mark as Ready for Pickup
                      </Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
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
  portalPillWrap: { alignItems: 'center', paddingTop: 6, paddingBottom: 4 },
  portalPill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  portalPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 6,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 19, fontWeight: '800' },
  headerSubtitle: { fontSize: 12, fontWeight: '500' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '500' },
  filterScroll: { paddingHorizontal: 18, gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 12.5, fontWeight: '700' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 100 },
  orderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  orderIdText: { fontSize: 15, fontWeight: '800' },
  customerMeta: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  itemsBox: {
    borderRadius: 10,
    padding: 10,
    gap: 4,
    marginBottom: 10,
  },
  itemLine: { fontSize: 12.5, fontWeight: '500' },
  priceDeliveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  orderTotal: { fontSize: 14.5, fontWeight: '800' },
  deliveryText: { fontSize: 11, fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  newActionRow: { flexDirection: 'row', gap: 10 },
  rejectBtn: {
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnText: { fontSize: 13, fontWeight: '700' },
  acceptBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  pickupBtn: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupBtnText: { fontSize: 13, fontWeight: '700' },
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
