import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from 'react-native-toast-message';

import { useTheme } from '@/store/ThemeContext';
import {
  getVendorProfile,
  getVendorStats,
  listPayouts,
  requestPayout,
  VendorPayout,
  VendorProfile,
  VendorStats,
} from '@/services/vendor.service';

export default function VendorPayoutsScreen() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [stats, setStats] = useState<VendorStats | null>(null);
  const [payouts, setPayouts] = useState<VendorPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  const loadData = useCallback(async () => {
    try {
      const [profileRes, statsRes, payoutsRes] = await Promise.all([
        getVendorProfile().catch(() => null),
        getVendorStats().catch(() => null),
        listPayouts().catch(() => null),
      ]);

      if (profileRes) {
        const pData = Array.isArray(profileRes.data)
          ? profileRes.data[0]
          : profileRes.data?.profile || profileRes.data;
        setProfile(pData || null);
      }

      if (statsRes) {
        const sData = statsRes.data?.stats || statsRes.data;
        setStats(sData || null);
      }

      if (payoutsRes) {
        const list = payoutsRes.data?.results || payoutsRes.data;
        setPayouts(Array.isArray(list) ? list : []);
      }
    } catch {
      // Keep graceful defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const availableBalance = parseFloat(stats?.current_balance || profile?.balance || '0') || 0;
  const totalRevenue = Number(stats?.total_revenue || 0);
  const pendingEscrow = payouts
    .filter((p) => p.status === 'PENDING')
    .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

  const maskedAccount = profile?.bank_account_number
    ? `A/C **${profile.bank_account_number.slice(-4)}`
    : 'A/C **8812';
  const bankLabel = `${profile?.bank_name || 'Nepal Investment Bank'} (${maskedAccount})`;

  const handleRequestPayout = async () => {
    const amt = parseFloat(withdrawAmount);
    if (!amt || amt <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Amount', text2: 'Enter a valid NPR amount.' });
      return;
    }
    if (amt > availableBalance) {
      Toast.show({ type: 'error', text1: 'Insufficient Balance', text2: 'Amount exceeds available earnings.' });
      return;
    }

    try {
      setSubmitting(true);
      await requestPayout(amt);
      setWithdrawModalVisible(false);
      setWithdrawAmount('');
      Toast.show({ type: 'success', text1: 'Payout Requested', text2: `NPR ${amt.toLocaleString()} transfer initiated.` });
      await loadData();
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Request Failed',
        text2: e?.response?.data?.detail || e?.message || 'Could not request payout.',
      });
    } finally {
      setSubmitting(false);
    }
  };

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
          <Text style={[styles.headerTitle, { color: textCharcoal }]}>Vendor Payouts</Text>
          <Text style={[styles.headerSubtitle, { color: textMuted }]}>Earnings & Settlement</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {/* Hero Earnings Card */}
        <LinearGradient
          colors={['#E86A42', '#D95D39', '#C64B28']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <Text style={styles.heroLabel}>Total Available Earnings</Text>
          <Text style={styles.heroAmount}>NPR {availableBalance.toLocaleString()}</Text>
          <Text style={styles.heroAccount}>Settled to: {bankLabel}</Text>

          <TouchableOpacity
            style={styles.transferBtn}
            onPress={() => setWithdrawModalVisible(true)}
            activeOpacity={0.9}
          >
            <MaterialCommunityIcons name="bank-outline" size={16} color={accentTerracotta} />
            <Text style={[styles.transferBtnText, { color: accentTerracotta }]}>
              Transfer to Bank / eSewa →
            </Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* 2. 2-Column Sales & Escrow Summary */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.summaryTop}>
              <Text style={[styles.summaryTitle, { color: textMuted }]} numberOfLines={1}>
                Sales (This Month)
              </Text>
              <View style={styles.growthPill}>
                <Text style={styles.growthText}>+16%</Text>
              </View>
            </View>
            <Text style={[styles.summaryVal, { color: textCharcoal }]}>
              NPR {totalRevenue.toLocaleString()}
            </Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.summaryTop}>
              <Text style={[styles.summaryTitle, { color: textMuted }]} numberOfLines={1}>
                Pending Settlement
              </Text>
              <Ionicons name="lock-closed-outline" size={14} color={textMuted} />
            </View>
            <Text style={[styles.summaryVal, { color: textCharcoal }]}>
              NPR {pendingEscrow.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* 3. Payout History List */}
        <View style={styles.historyHeader}>
          <Text style={[styles.historyTitle, { color: textCharcoal }]}>Payout History</Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text style={[styles.viewStatementLink, { color: accentTerracotta }]}>View Statement</Text>
          </TouchableOpacity>
        </View>

        {loading && payouts.length === 0 ? (
          <ActivityIndicator color={accentTerracotta} style={{ marginTop: 24 }} />
        ) : payouts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Ionicons name="wallet-outline" size={38} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textCharcoal }]}>No payouts yet</Text>
            <Text style={[styles.emptySub, { color: textMuted }]}>
              Your bank transfers and order settlements will appear here.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {payouts.map((item) => {
              const isPaid = item.status === 'PAID';
              const isPending = item.status === 'PENDING';
              const dateStr = new Date(item.paid_at || item.requested_at).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });

              return (
                <View key={item.id} style={[styles.historyRow, { backgroundColor: cardBg, borderColor: borderSand }]}>
                  <View style={[styles.historyIconBox, { backgroundColor: isPaid ? '#FEF3C7' : '#F3ECE2' }]}>
                    <MaterialCommunityIcons
                      name={isPaid ? 'currency-inr' : 'bank-transfer'}
                      size={18}
                      color={isPaid ? '#D97706' : textMuted}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.historyRowTitle, { color: textCharcoal }]} numberOfLines={1}>
                      {item.transaction_id ? `Settlement #${item.transaction_id}` : `Payout Request #${item.id}`}
                    </Text>
                    <Text style={[styles.historyRowMeta, { color: textMuted }]}>
                      {isPaid ? 'Completed' : isPending ? 'Pending' : 'Rejected'} • {dateStr}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.historyAmount, { color: isPaid ? '#16A34A' : textCharcoal }]}>
                      {isPaid ? '+' : '-'} NPR {parseFloat(item.amount || '0').toLocaleString()}
                    </Text>
                    <Text style={[styles.historyStatusTag, { color: textMuted }]}>
                      {isPaid ? 'Settled' : item.status}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Withdraw Modal */}
      <Modal visible={withdrawModalVisible} transparent animationType="fade" onRequestClose={() => setWithdrawModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Text style={[styles.modalTitle, { color: textCharcoal }]}>Transfer to Bank / eSewa</Text>
            <Text style={[styles.modalSub, { color: textMuted }]}>
              Available Balance: NPR {availableBalance.toLocaleString()}
            </Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: bgPaper, borderColor: borderSand, color: textCharcoal }]}
              placeholder="Enter amount in NPR"
              placeholderTextColor={textMuted}
              keyboardType="numeric"
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: borderSand }]}
                onPress={() => setWithdrawModalVisible(false)}
              >
                <Text style={[styles.modalCancelText, { color: textCharcoal }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, { backgroundColor: accentTerracotta }]}
                onPress={handleRequestPayout}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm Transfer</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 12,
    gap: 6,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 19, fontWeight: '800' },
  headerSubtitle: { fontSize: 12, fontWeight: '500' },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 100 },
  heroCard: {
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
  },
  heroLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, fontWeight: '600' },
  heroAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginTop: 4 },
  heroAccount: { color: 'rgba(255,255,255,0.88)', fontSize: 11.5, marginTop: 4, marginBottom: 14 },
  transferBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  transferBtnText: { fontSize: 13.5, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 6,
  },
  summaryTitle: { fontSize: 11.5, fontWeight: '600', flexShrink: 1 },
  growthPill: { backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  growthText: { color: '#16A34A', fontSize: 10, fontWeight: '800' },
  summaryVal: { fontSize: 16, fontWeight: '900' },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  historyTitle: { fontSize: 16, fontWeight: '800' },
  viewStatementLink: { fontSize: 12.5, fontWeight: '700' },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  historyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyRowTitle: { fontSize: 13.5, fontWeight: '700' },
  historyRowMeta: { fontSize: 11.5, marginTop: 2 },
  historyAmount: { fontSize: 13.5, fontWeight: '800' },
  historyStatusTag: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptySub: { fontSize: 12.5, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalSub: { fontSize: 13 },
  modalInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '600',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700' },
  modalConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
