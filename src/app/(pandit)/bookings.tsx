import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Switch,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';

import { useTheme } from '@/store/ThemeContext';
import { useAuthStore } from '@/store/auth.store';
import { fetchBookings, updateBookingStatus } from '@/services/booking.service';
import { togglePanditAvailability } from '@/services/pandit.service';
import { getImageUrl } from '@/utils/image';

type BookingFilter = 'PENDING' | 'ACCEPTED' | 'COMPLETED';

export default function PanditBookingsScreen() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const { user, syncProfile } = useAuthStore();
  const isDark = theme === 'dark';

  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<BookingFilter>('PENDING');
  const [isAvailable, setIsAvailable] = useState<boolean>(
    user?.pandit_profile?.is_available ?? true
  );

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  const loadBookings = useCallback(async () => {
    try {
      const [res] = await Promise.all([
        fetchBookings({ status: activeTab }),
        syncProfile().catch(() => null),
      ]);
      const data = res.data?.results || res.data || [];
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, syncProfile]);

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [loadBookings])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBookings();
    setRefreshing(false);
  }, [loadBookings]);

  const handleToggleOnline = async (val: boolean) => {
    const prev = isAvailable;
    setIsAvailable(val);
    try {
      await togglePanditAvailability(val);
      Toast.show({
        type: 'success',
        text1: val ? 'You are now Online' : 'You are now Offline',
      });
    } catch {
      setIsAvailable(prev);
      Toast.show({ type: 'error', text1: 'Failed to update availability' });
    }
  };

  const handleStatusUpdate = async (id: number, status: 'ACCEPTED' | 'CANCELLED' | 'COMPLETED') => {
    try {
      await updateBookingStatus(id, { status });
      Toast.show({
        type: 'success',
        text1:
          status === 'ACCEPTED'
            ? 'Booking Accepted'
            : status === 'COMPLETED'
            ? 'Puja Completed'
            : 'Booking Declined',
      });
      loadBookings();
    } catch {
      Alert.alert('Error', 'Failed to update booking status.');
    }
  };

  const TABS: { key: BookingFilter; label: string }[] = useMemo(
    () => [
      { key: 'PENDING', label: 'Pending' },
      { key: 'ACCEPTED', label: 'Confirmed' },
      { key: 'COMPLETED', label: 'Completed' },
    ],
    []
  );

  const avatarUri = user?.profile_pic_url ? getImageUrl(user.profile_pic_url) : null;

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Centered PANDIT PORTAL Pill */}
      <View style={styles.portalPillWrap}>
        <View style={[styles.portalPill, { backgroundColor: isDark ? accentTerracotta + '22' : '#F3ECE2' }]}>
          <Text style={[styles.portalPillText, { color: accentTerracotta }]}>PANDIT PORTAL</Text>
        </View>
      </View>

      {/* Header with Availability Toggle */}
      <View style={[styles.header, { borderBottomColor: borderSand }]}>
        <TouchableOpacity
          style={styles.headerLeft}
          onPress={() => router.push('/(pandit)/profile' as any)}
          activeOpacity={0.85}
        >
          <View style={[styles.avatarBox, { backgroundColor: cardBg, borderColor: borderSand }]}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : (
              <Ionicons name="person" size={20} color={accentTerracotta} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerName, { color: textCharcoal }]} numberOfLines={1}>
              {user?.name || 'Acharya Ji'}
            </Text>
            <Text style={[styles.headerSub, { color: textMuted }]}>
              {isAvailable ? 'Online • Accepting Pujas' : 'Offline • Paused'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.availabilityWrap}>
          <Switch
            value={isAvailable}
            onValueChange={handleToggleOnline}
            trackColor={{ false: '#D1D5DB', true: '#16A34A' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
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
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Bookings List */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {loading && bookings.length === 0 ? (
          <ActivityIndicator color={accentTerracotta} size="large" style={{ marginTop: 40 }} />
        ) : bookings.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Ionicons name="calendar-outline" size={44} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textCharcoal }]}>No {activeTab.toLowerCase()} bookings</Text>
            <Text style={[styles.emptySub, { color: textMuted }]}>
              New puja requests from devotees will appear here.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {bookings.map((item) => {
              const statusUpper = String(item.status || 'PENDING').toUpperCase();
              const isPending = statusUpper === 'PENDING';
              const isConfirmed = statusUpper === 'ACCEPTED' || statusUpper === 'CONFIRMED';

              return (
                <View key={item.id} style={[styles.card, { backgroundColor: cardBg, borderColor: borderSand }]}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pujaName, { color: textCharcoal }]} numberOfLines={1}>
                        {item.puja_details?.name || item.service_name || 'Vedic Puja'}
                      </Text>
                      <Text style={[styles.customerName, { color: textMuted }]}>
                        Devotee: {item.user_details?.full_name || 'Customer'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isPending ? '#FEF3C7' : isConfirmed ? '#DCFCE7' : '#F3ECE2' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: isPending ? '#D97706' : isConfirmed ? '#16A34A' : textMuted },
                        ]}
                      >
                        {statusUpper}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.detailsBox, { backgroundColor: bgPaper }]}>
                    <View style={styles.detailRow}>
                      <Ionicons name="calendar-outline" size={14} color={textMuted} />
                      <Text style={[styles.detailText, { color: textCharcoal }]}>
                        {item.booking_date ? dayjs(item.booking_date).format('DD MMM, YYYY') : 'Scheduled'}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons name="time-outline" size={14} color={textMuted} />
                      <Text style={[styles.detailText, { color: textCharcoal }]}>
                        {item.booking_time || '10:00 AM'}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons name="location-outline" size={14} color={textMuted} />
                      <Text style={[styles.detailText, { color: textCharcoal }]} numberOfLines={1}>
                        {item.service_location === 'ONLINE' ? 'Live Video Puja' : item.location || 'Home Visit'}
                      </Text>
                    </View>
                  </View>

                  {isPending && (
                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={[styles.declineBtn, { borderColor: borderSand }]}
                        onPress={() => handleStatusUpdate(item.id, 'CANCELLED')}
                      >
                        <Text style={[styles.declineText, { color: textCharcoal }]}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.acceptBtn, { backgroundColor: accentTerracotta }]}
                        onPress={() => handleStatusUpdate(item.id, 'ACCEPTED')}
                      >
                        <Text style={styles.acceptText}>Accept Request</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {isConfirmed && (
                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={[styles.acceptBtn, { backgroundColor: accentTerracotta }]}
                        onPress={() =>
                          router.push({
                            pathname: '/video',
                            params: {
                              bookingId: item.id,
                              role: 'pandit',
                              peerName: item.user_details?.full_name || 'Customer',
                              serviceName: item.service_name || item.puja_details?.name,
                            },
                          } as any)
                        }
                      >
                        <Ionicons name="videocam-outline" size={16} color="#FFFFFF" />
                        <Text style={styles.acceptText}>Join Live Room</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.completeOutlineBtn, { borderColor: '#16A34A' }]}
                        onPress={() => handleStatusUpdate(item.id, 'COMPLETED')}
                      >
                        <Text style={styles.completeOutlineText}>Complete Puja</Text>
                      </TouchableOpacity>
                    </View>
                  )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatarBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerName: { fontSize: 16, fontWeight: '800' },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  availabilityWrap: { alignItems: 'flex-end' },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 8,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
  },
  filterPillText: { fontSize: 12.5, fontWeight: '700' },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 100 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  pujaName: { fontSize: 15.5, fontWeight: '800' },
  customerName: { fontSize: 12.5, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  detailsBox: { borderRadius: 10, padding: 10, gap: 6, marginBottom: 12 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 12.5, fontWeight: '500' },
  actionRow: { flexDirection: 'row', gap: 10 },
  declineBtn: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: { fontSize: 13, fontWeight: '700' },
  acceptBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  acceptText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  completeOutlineBtn: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeOutlineText: { color: '#16A34A', fontSize: 12.5, fontWeight: '800' },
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
