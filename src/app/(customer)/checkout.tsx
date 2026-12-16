import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useCartStore } from '@/store/cart.store';
import { useAuthStore } from '@/store/auth.store';
import { useTheme } from '@/store/ThemeContext';
import { checkoutSamagri } from '@/services/samagri.service';
import { verifyKhaltiPayment } from '@/services/payment.service';
import { LazyLoader } from '@/components/ui/LazyLoader';
import { useStripe } from '@stripe/stripe-react-native';

const MapLocationPicker = React.lazy(() => import('@/components/ui/MapLocationPicker'));

const PaymentWebView = React.lazy(() =>
  import('@/components/common/PaymentWebView').then((m) => ({ default: m.PaymentWebView }))
);

export default function ShopCheckoutScreen() {
  const router = useRouter();
  const { items, totalItems, totalPrice, clearCart } = useCartStore();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';
  const accentTint = isDark ? accentTerracotta + '1E' : '#FDF3EF';

  const [formData, setFormData] = useState({
    full_name: useAuthStore.getState().user?.name || '',
    email: useAuthStore.getState().user?.email || '',
    phone_number: useAuthStore.getState().user?.phone || '',
    shipping_address: 'Itahari-4, Koshi Province, Nepal',
    city: 'Itahari',
  });
  const [editingAddress, setEditingAddress] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<'khalti' | 'esewa' | 'stripe' | 'cod'>('khalti');
  const [loading, setLoading] = useState(false);
  const [showWebView, setShowWebView] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState('');
  const [formHtml, setFormHtml] = useState('');

  const deliveryFee = items.length > 0 ? 100 : 0;
  const total = totalPrice + deliveryFee;
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const handleCheckout = async () => {
    if (!formData.full_name || !formData.phone_number || !formData.shipping_address || !formData.city) {
      setEditingAddress(true);
      Alert.alert('Required', 'Please fill in all personal and shipping details.');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        ...formData,
        payment_method: selectedMethod.toUpperCase() as any,
        items: items.map((item) => ({ id: Number(item.id), quantity: item.quantity })),
      };

      const response = await checkoutSamagri(payload);

      if (selectedMethod === 'cod') {
        clearCart();
        router.replace('/(customer)/shop/orders');
        Alert.alert('Success', 'Order placed successfully! Please pay on delivery.');
        return;
      }

      const targetUrl = response.payment_url || response.checkout_url;

      if (targetUrl) {
        const esewaData = response.form_data || response.formData;
        if (selectedMethod === 'esewa' && esewaData) {
          const formFields = Object.keys(esewaData)
            .map((key) => `<input type="hidden" name="${key}" value="${String(esewaData[key]).replace(/"/g, '&quot;')}" />`)
            .join('');

          const htmlContent = `
            <html>
              <body onload="document.getElementById('esewaForm').submit();">
                <form id="esewaForm" action="${targetUrl}" method="POST">${formFields}</form>
              </body>
            </html>
          `;
          setFormHtml(htmlContent);
          setPaymentUrl('');
        } else {
          setPaymentUrl(targetUrl);
          setFormHtml('');
        }
        setShowWebView(true);
      } else if (selectedMethod === 'stripe') {
        if (!response.client_secret) throw new Error('Stripe client secret missing');

        const { error: initError } = await initPaymentSheet({
          paymentIntentClientSecret: response.client_secret,
          merchantDisplayName: 'PanditYatra Shop',
        });

        if (initError) {
          Alert.alert('Error', initError.message);
          return;
        }

        const { error: presentError } = await presentPaymentSheet();
        if (presentError) {
          if (presentError.code !== 'Canceled') Alert.alert('Error', presentError.message);
        } else {
          clearCart();
          router.replace('/(customer)/shop/orders');
          Alert.alert('Success', 'Order placed successfully!');
        }
      } else {
        Alert.alert('Payment Error', 'Failed to retrieve payment gateway URL.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to process checkout');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = async (khaltiParams?: Record<string, any>) => {
    try {
      setLoading(true);
      if (khaltiParams && Object.keys(khaltiParams).length > 0) {
        await verifyKhaltiPayment(khaltiParams);
      }
      clearCart();
      router.replace('/(customer)/shop/orders');
      Alert.alert('Success', 'Order placed successfully!');
    } catch {
      Alert.alert('Verification Failed', 'Check your order status in dashboard.');
      router.replace('/(customer)/shop/orders');
    } finally {
      setLoading(false);
    }
  };

  if (showWebView && (paymentUrl || formHtml)) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: bgPaper }]}>
        <View style={[styles.header, { backgroundColor: cardBg, borderBottomColor: borderSand }]}>
          <TouchableOpacity onPress={() => setShowWebView(false)} style={styles.backButton}>
            <Ionicons name="close" size={24} color={textCharcoal} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textCharcoal }]}>Payment Gateway</Text>
          <View style={{ width: 36 }} />
        </View>
        <LazyLoader>
          <PaymentWebView
            url={paymentUrl}
            html={formHtml}
            onSuccess={() => handlePaymentSuccess()}
            onFailure={() => setShowWebView(false)}
            onCancel={() => setShowWebView(false)}
          />
        </LazyLoader>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {/* 1. Header */}
        <View style={[styles.header, { borderBottomColor: borderSand }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color={textCharcoal} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textCharcoal }]}>Checkout</Text>
          <Text style={[styles.stepSubtitle, { color: textMuted }]}>Step 2 of 2</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* 2. Delivery Address Card */}
          <View style={[styles.addressCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.addressTopRow}>
              <View style={styles.addressTitleWrap}>
                <Ionicons name="location-outline" size={18} color={textCharcoal} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.addressTitle, { color: textCharcoal }]}>Delivery Address</Text>
                  <Text style={[styles.addressText, { color: textMuted }]} numberOfLines={2}>
                    {formData.shipping_address || 'Select your delivery location'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setEditingAddress(!editingAddress)}>
                <Text style={[styles.changeLink, { color: accentTerracotta }]}>
                  {editingAddress ? 'Done' : 'Change'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Subtle Map Preview Strip */}
            <View style={[styles.mapStrip, { backgroundColor: isDark ? '#1F2421' : '#EAE6DF', borderColor: borderSand }]}>
              <View style={styles.mapGridLineH} />
              <View style={styles.mapGridLineV} />
              <Ionicons name="location" size={26} color={accentTerracotta} style={{ marginBottom: 4 }} />
              <TouchableOpacity
                style={[styles.viewMapPill, { backgroundColor: cardBg, borderColor: borderSand }]}
                onPress={() => setEditingAddress(true)}
                activeOpacity={0.85}
              >
                <Text style={[styles.viewMapText, { color: textCharcoal }]}>View on Map</Text>
              </TouchableOpacity>
            </View>

            {editingAddress && (
              <View style={styles.editAddressFields}>
                <TextInput
                  style={[styles.inlineInput, { backgroundColor: bgPaper, borderColor: borderSand, color: textCharcoal }]}
                  value={formData.full_name}
                  onChangeText={(t) => setFormData({ ...formData, full_name: t })}
                  placeholder="Full Name"
                  placeholderTextColor={textMuted}
                />
                <TextInput
                  style={[styles.inlineInput, { backgroundColor: bgPaper, borderColor: borderSand, color: textCharcoal }]}
                  value={formData.phone_number}
                  onChangeText={(t) => setFormData({ ...formData, phone_number: t })}
                  placeholder="Phone Number (+977)"
                  placeholderTextColor={textMuted}
                  keyboardType="phone-pad"
                />
                <LazyLoader height={54}>
                  <MapLocationPicker
                    value={formData.shipping_address}
                    label="Select Delivery Location"
                    placeholder="Pick your delivery point on the map"
                    colors={colors}
                    isDark={isDark}
                    onSelect={(location) => {
                      setFormData((prev) => ({
                        ...prev,
                        shipping_address: location.address,
                        city: location.city || prev.city,
                      }));
                    }}
                  />
                </LazyLoader>
                <TextInput
                  style={[styles.inlineInput, { backgroundColor: bgPaper, borderColor: borderSand, color: textCharcoal }]}
                  value={formData.city}
                  onChangeText={(t) => setFormData({ ...formData, city: t })}
                  placeholder="City (e.g. Itahari)"
                  placeholderTextColor={textMuted}
                />
              </View>
            )}
          </View>

          {/* 3. 2x2 Payment Method Selector Grid */}
          <Text style={[styles.sectionHeading, { color: textCharcoal }]}>Select Payment Method</Text>
          <View style={styles.methodGrid}>
            <PaymentMethodTile
              name="Khalti Wallet"
              image={require('@/assets/images/khalti.png')}
              selected={selectedMethod === 'khalti'}
              onSelect={() => setSelectedMethod('khalti')}
              cardBg={cardBg}
              borderSand={borderSand}
              textCharcoal={textCharcoal}
              accentTerracotta={accentTerracotta}
              accentTint={accentTint}
            />
            <PaymentMethodTile
              name="eSewa Wallet"
              image={require('@/assets/images/eswa.jpg')}
              selected={selectedMethod === 'esewa'}
              onSelect={() => setSelectedMethod('esewa')}
              cardBg={cardBg}
              borderSand={borderSand}
              textCharcoal={textCharcoal}
              accentTerracotta={accentTerracotta}
              accentTint={accentTint}
            />
            <PaymentMethodTile
              name="Stripe / Credit Card"
              icon="credit-card-outline"
              selected={selectedMethod === 'stripe'}
              onSelect={() => setSelectedMethod('stripe')}
              cardBg={cardBg}
              borderSand={borderSand}
              textCharcoal={textCharcoal}
              accentTerracotta={accentTerracotta}
              accentTint={accentTint}
            />
            <PaymentMethodTile
              name="Cash on Delivery"
              icon="cash-multiple"
              selected={selectedMethod === 'cod'}
              onSelect={() => setSelectedMethod('cod')}
              cardBg={cardBg}
              borderSand={borderSand}
              textCharcoal={textCharcoal}
              accentTerracotta={accentTerracotta}
              accentTint={accentTint}
            />
          </View>

          {/* 4. Order Summary Box */}
          <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: textMuted }]}>
                {totalItems || items.length} Items Selected
              </Text>
              <Text style={[styles.priceVal, { color: textCharcoal }]}>
                NPR {totalPrice.toLocaleString()}
              </Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: textMuted }]}>Delivery Charge</Text>
              <Text style={[styles.priceVal, { color: textCharcoal }]}>
                NPR {deliveryFee.toLocaleString()}
              </Text>
            </View>
            <View style={[styles.dashedDivider, { borderColor: borderSand }]} />
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: textCharcoal }]}>Payable Amount:</Text>
              <Text style={[styles.totalValue, { color: textCharcoal }]}>
                NPR {total.toLocaleString()}
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Encrypted CTA Footer */}
        <View style={[styles.footer, { backgroundColor: bgPaper, borderTopColor: borderSand }]}>
          <TouchableOpacity
            style={[styles.payBtn, { backgroundColor: accentTerracotta }]}
            onPress={handleCheckout}
            disabled={loading}
            activeOpacity={0.88}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="lock-closed-outline" size={18} color="#FFFFFF" />
                <Text style={styles.payBtnText}>Confirm & Pay NPR {total.toLocaleString()}</Text>
              </>
            )}
          </TouchableOpacity>
          <Text style={[styles.trustCaption, { color: textMuted }]}>
            All transactions are encrypted and 100% secure
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const PaymentMethodTile = ({
  name,
  image,
  icon,
  selected,
  onSelect,
  cardBg,
  borderSand,
  textCharcoal,
  accentTerracotta,
  accentTint,
}: any) => (
  <TouchableOpacity
    onPress={onSelect}
    activeOpacity={0.85}
    style={[
      styles.methodTile,
      {
        backgroundColor: selected ? accentTint : cardBg,
        borderColor: selected ? accentTerracotta : borderSand,
      },
    ]}
  >
    {selected && (
      <View style={[styles.checkCircle, { backgroundColor: accentTerracotta }]}>
        <Ionicons name="checkmark" size={11} color="#FFF" />
      </View>
    )}
    <View style={styles.methodIconWrap}>
      {image ? (
        <Image source={image} style={styles.methodImg} contentFit="contain" />
      ) : (
        <MaterialCommunityIcons name={icon} size={26} color={textCharcoal} />
      )}
    </View>
    <Text style={[styles.methodName, { color: textCharcoal }]} numberOfLines={1}>
      {name}
    </Text>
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
  backButton: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  stepSubtitle: { fontSize: 12, fontWeight: '600' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 24 },
  addressCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
  },
  addressTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  addressTitleWrap: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, flex: 1 },
  addressTitle: { fontSize: 14, fontWeight: '800' },
  addressText: { fontSize: 12, marginTop: 2, lineHeight: 17 },
  changeLink: { fontSize: 13, fontWeight: '700' },
  mapStrip: {
    height: 92,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  mapGridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '48%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  mapGridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '52%',
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  viewMapPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  viewMapText: { fontSize: 11, fontWeight: '700' },
  editAddressFields: { gap: 10, marginTop: 12 },
  inlineInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '500',
  },
  sectionHeading: { fontSize: 15, fontWeight: '800', marginBottom: 10 },
  methodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  methodTile: {
    width: '48.2%',
    borderRadius: 14,
    borderWidth: 1.3,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  methodIconWrap: { height: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  methodImg: { width: 30, height: 30, borderRadius: 6 },
  methodName: { fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  checkCircle: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  priceLabel: { fontSize: 13.5, fontWeight: '500' },
  priceVal: { fontSize: 13.5, fontWeight: '700' },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 4,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: 15, fontWeight: '800' },
  totalValue: { fontSize: 16, fontWeight: '900' },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    borderTopWidth: 1,
  },
  payBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  payBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  trustCaption: { textAlign: 'center', fontSize: 11, fontWeight: '500', marginTop: 8 },
});
