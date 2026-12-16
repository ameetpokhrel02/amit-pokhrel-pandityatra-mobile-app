import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { LogoutModal } from '@/components/ui/LogoutModal';
import { DeleteAccountModal } from '@/components/ui/DeleteAccountModal';
import { useTheme } from '@/store/ThemeContext';
import { useAuthStore } from '@/store/auth.store';
import { useLocationStore } from '@/store/location.store';
import { listBookings } from '@/services/booking.service';
import { fetchMyOrders } from '@/services/samagri.service';
import { getImageUrl } from '@/utils/image';

export default function ProfileScreen() {
  const router = useRouter();
  const { theme, colors } = useTheme();
  const { user, logout, isAuthenticated, syncProfile } = useAuthStore();
  const { countryName } = useLocationStore();
  const { t, i18n } = useTranslation();
  const isDark = theme === 'dark';

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [activeOrdersCount, setActiveOrdersCount] = useState(0);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const dividerSand = isDark ? colors.border : '#F3EDE4';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const sectionLabelColor = isDark ? colors.text + '70' : '#7D7263';
  const accentTerracotta = '#D95D39';
  const iconTint = isDark ? accentTerracotta + '20' : '#FDF3EF';

  const loadProfileMetrics = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      await syncProfile();

      const [bookingsResponse, ordersResponse] = await Promise.all([
        listBookings().catch(() => null),
        fetchMyOrders().catch(() => null),
      ]);

      if (bookingsResponse) {
        const bookingsRaw = bookingsResponse?.data || bookingsResponse;
        const bookingsData = Array.isArray(bookingsRaw)
          ? bookingsRaw
          : bookingsRaw?.results || [];

        const upcoming = bookingsData.filter(
          (b: any) => b.status === 'PENDING' || b.status === 'CONFIRMED' || b.status === 'ACCEPTED'
        );
        const pendingReviews = bookingsData.filter(
          (b: any) => b.status === 'COMPLETED' && !b.is_reviewed
        );
        setUpcomingCount(upcoming.length);
        setPendingReviewCount(pendingReviews.length);
      }

      if (ordersResponse) {
        const ordersArr = Array.isArray(ordersResponse)
          ? ordersResponse
          : (ordersResponse as any)?.results || [];
        const inTransit = ordersArr.filter(
          (o: any) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'
        );
        setActiveOrdersCount(inTransit.length);
      }
    } catch (error) {
      console.warn('Error loading profile metrics:', error);
    }
  }, [isAuthenticated, syncProfile]);

  useFocusEffect(
    useCallback(() => {
      loadProfileMetrics();
    }, [loadProfileMetrics])
  );

  const toggleLanguage = async () => {
    const newLang = i18n.language === 'en' ? 'np' : 'en';
    await i18n.changeLanguage(newLang);
    await AsyncStorage.setItem('language', newLang);
    Toast.show({
      type: 'success',
      text1: newLang === 'en' ? 'Language: English' : 'भाषा: नेपाली',
    });
  };

  const handleLogout = async () => {
    try {
      setShowLogoutModal(false);
      await logout();
      Toast.show({
        type: 'success',
        text1: 'Logged out',
        text2: 'You have been signed out successfully.',
      });
      router.replace('/(public)/role-selection');
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Logout failed',
        text2: error?.message || 'Please try again.',
      });
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setShowDeleteModal(false);
      setLoading(true);
      await import('@/services/auth.service').then((m) => m.deleteProfile());
      await logout();
      Toast.show({
        type: 'success',
        text1: 'Account deleted',
        text2: 'Your account has been removed successfully.',
      });
      router.replace('/(public)/role-selection');
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Delete failed',
        text2: error?.message || 'Failed to delete account.',
      });
    } finally {
      setLoading(false);
    }
  };

  const profileAvatarUri = user?.profile_pic_url ? getImageUrl(user.profile_pic_url) : null;
  const contactSubtitle = user?.phone
    ? `${user.phone} • ${countryName || 'Kathmandu'}`
    : user?.email || `Kathmandu, ${countryName || 'Nepal'}`;

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* 1. Header */}
      <View style={[styles.header, { borderBottomColor: borderSand }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <Ionicons name="chevron-back" size={24} color={textCharcoal} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textCharcoal }]}>
          {t('profile.title', { defaultValue: 'Profile' })}
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/(customer)/preferences' as any)}
          style={styles.headerIconBtn}
        >
          <Ionicons name="settings-outline" size={22} color={textCharcoal} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. User Identity Card (Logged-In vs. Guest) */}
        {isAuthenticated ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => router.push('/(customer)/edit-profile' as any)}
            style={[styles.identityCard, { backgroundColor: cardBg, borderColor: borderSand }]}
          >
            <Image
              source={
                profileAvatarUri
                  ? { uri: profileAvatarUri }
                  : require('@/assets/images/pandit-avatar.png')
              }
              style={styles.avatarImage}
              contentFit="cover"
            />
            <View style={styles.identityInfo}>
              <Text style={[styles.userName, { color: textCharcoal }]} numberOfLines={1}>
                {user?.name || 'Sacred Soul'}
              </Text>
              <Text style={[styles.userSubtitle, { color: textMuted }]} numberOfLines={1}>
                {contactSubtitle}
              </Text>
              <View style={styles.customerBadge}>
                <Text style={styles.customerBadgeText}>CUSTOMER</Text>
              </View>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={[styles.guestCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.guestTop}>
              <View style={[styles.guestIconBox, { backgroundColor: iconTint }]}>
                <Ionicons name="person-outline" size={26} color={accentTerracotta} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.userName, { color: textCharcoal }]}>Guest Devotee</Text>
                <Text style={[styles.userSubtitle, { color: textMuted }]}>
                  Sign in to sync your bookings, orders, and Kundali charts.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.guestSignInBtn, { backgroundColor: accentTerracotta }]}
              onPress={() => router.push('/(public)/role-selection')}
              activeOpacity={0.88}
            >
              <Text style={styles.guestSignInText}>Sign In to Sync Bookings & Kundali</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 3. Grouped Section 1 — MY SPIRITUAL JOURNEY */}
        <Text style={[styles.sectionHeader, { color: sectionLabelColor }]}>
          MY SPIRITUAL JOURNEY
        </Text>
        <View style={[styles.groupCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
          <MenuRow
            icon="person"
            title="Edit Profile"
            subtitle="Update your personal details"
            iconTint={iconTint}
            iconColor={accentTerracotta}
            textColor={textCharcoal}
            subtitleColor={textMuted}
            onPress={() => router.push('/(customer)/edit-profile' as any)}
          />
          <View style={[styles.rowDivider, { backgroundColor: dividerSand }]} />
          <MenuRow
            icon="calendar"
            title="My Bookings"
            subtitle={`${upcomingCount} upcoming ${upcomingCount === 1 ? 'ritual' : 'rituals'}`}
            iconTint={iconTint}
            iconColor={accentTerracotta}
            textColor={textCharcoal}
            subtitleColor={textMuted}
            onPress={() => router.push('/(customer)/bookings' as any)}
          />
          <View style={[styles.rowDivider, { backgroundColor: dividerSand }]} />
          <MenuRow
            icon="dharmachakra"
            iconSet="mci"
            title="My Kundali & Horoscope"
            subtitle="View birth chart"
            iconTint={isDark ? iconTint : '#FEF6E6'}
            iconColor="#D97706"
            textColor={textCharcoal}
            subtitleColor={textMuted}
            onPress={() => router.push('/(customer)/kundali' as any)}
          />
          <View style={[styles.rowDivider, { backgroundColor: dividerSand }]} />
          <MenuRow
            icon="bag-handle"
            title="My Puja Samagri Orders"
            subtitle={`${activeOrdersCount} in transit`}
            iconTint={iconTint}
            iconColor={accentTerracotta}
            textColor={textCharcoal}
            subtitleColor={textMuted}
            onPress={() => router.push('/(customer)/shop/orders' as any)}
          />
        </View>

        {/* 4. Grouped Section 2 — FEEDBACK & SETTINGS */}
        <Text style={[styles.sectionHeader, { color: sectionLabelColor }]}>
          FEEDBACK & SETTINGS
        </Text>
        <View style={[styles.groupCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
          <MenuRow
            icon="star"
            title="Rate Pandits I Booked"
            subtitle="Share feedback on completed pujas"
            iconTint={isDark ? iconTint : '#FEF6E6'}
            iconColor="#F59E0B"
            textColor={textCharcoal}
            subtitleColor={textMuted}
            badgeCount={pendingReviewCount}
            onPress={() => router.push('/(customer)/reviews/pending' as any)}
          />
          <View style={[styles.rowDivider, { backgroundColor: dividerSand }]} />
          <MenuRow
            icon="globe-outline"
            title="Language"
            subtitle={i18n.language === 'en' ? 'English / नेपाली' : 'नेपाली / English'}
            iconTint={iconTint}
            iconColor={accentTerracotta}
            textColor={textCharcoal}
            subtitleColor={textMuted}
            onPress={toggleLanguage}
          />
          <View style={[styles.rowDivider, { backgroundColor: dividerSand }]} />
          <MenuRow
            icon="chatbubble-ellipses"
            title="Help & Customer Support"
            subtitle="FAQs, contact & support"
            iconTint={isDark ? iconTint : '#FEF6E6'}
            iconColor="#D97706"
            textColor={textCharcoal}
            subtitleColor={textMuted}
            onPress={() => router.push('/(customer)/help' as any)}
          />
          {isAuthenticated && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: dividerSand }]} />
              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => setShowLogoutModal(true)}
                activeOpacity={0.75}
              >
                <View style={[styles.menuIconBox, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="log-out-outline" size={19} color="#C62828" />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={[styles.menuTitle, { color: '#C62828' }]}>Log Out</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#C62828" style={{ opacity: 0.7 }} />
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>

      <LogoutModal
        visible={showLogoutModal}
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />

      <DeleteAccountModal
        visible={showDeleteModal}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteAccount}
        isLoading={loading}
      />
    </SafeAreaView>
  );
}

const MenuRow = ({
  icon,
  iconSet = 'ion',
  title,
  subtitle,
  iconTint,
  iconColor,
  textColor,
  subtitleColor,
  badgeCount = 0,
  onPress,
}: any) => (
  <TouchableOpacity style={styles.menuRow} onPress={onPress} activeOpacity={0.75}>
    <View style={[styles.menuIconBox, { backgroundColor: iconTint }]}>
      {iconSet === 'mci' ? (
        <MaterialCommunityIcons name={icon} size={20} color={iconColor} />
      ) : (
        <Ionicons name={icon} size={19} color={iconColor} />
      )}
    </View>
    <View style={styles.menuTextCol}>
      <Text style={[styles.menuTitle, { color: textColor }]} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.menuSubtitle, { color: subtitleColor }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
    {badgeCount > 0 && (
      <View style={styles.pendingBadge}>
        <Text style={styles.pendingBadgeText}>{badgeCount}</Text>
      </View>
    )}
    <Ionicons name="chevron-forward" size={18} color={subtitleColor} style={{ opacity: 0.7 }} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 24,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    marginBottom: 20,
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  identityInfo: { flex: 1 },
  userName: { fontSize: 17, fontWeight: '800' },
  userSubtitle: { fontSize: 12.5, marginTop: 2 },
  customerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 7,
  },
  customerBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  guestCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    marginBottom: 20,
  },
  guestTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  guestIconBox: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guestSignInBtn: {
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestSignInText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 20,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: { flex: 1 },
  menuTitle: { fontSize: 14.5, fontWeight: '700' },
  menuSubtitle: { fontSize: 12, marginTop: 1.5 },
  rowDivider: { height: 1, marginLeft: 62 },
  pendingBadge: {
    backgroundColor: '#D95D39',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  pendingBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
