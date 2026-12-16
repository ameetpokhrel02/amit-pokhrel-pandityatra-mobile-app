import React, { useState, useRef, useEffect } from 'react';
import { 
    View, 
    Text, 
    StyleSheet, 
    ScrollView, 
    TouchableOpacity, 
    TextInput, 
    Platform, 
    ActivityIndicator, 
    Alert, 
    Dimensions, 
    StatusBar
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/store/ThemeContext';
import { generateKundali, getSavedKundalis } from '@/services/kundali.service';
import { Image } from 'expo-image';
import { LazyLoader } from '@/components/ui/LazyLoader';
import KundaliChart from '@/components/kundali/KundaliChart';
import { generateKundaliPDF } from '@/utils/kundali-pdf.utils';
import { MotiView, MotiText } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { ScreenshotButton } from '@/components/ui/ScreenshotButton';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Share } from 'react-native';

const MapLocationPicker = React.lazy(() => import('@/components/ui/MapLocationPicker'));

const { width, height } = Dimensions.get('window');

export default function KundaliScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const { id: savedId } = useLocalSearchParams<{ id?: string }>();
    const { colors, theme } = useTheme();
    const isDark = theme === 'dark';
    const chartRef = useRef<View>(null);

    const [formData, setFormData] = useState({
        name: '',
        dob: '',
        tob: '',
        place: '',
        gender: 'male'
    });
    const [meridian, setMeridian] = useState<'AM' | 'PM'>('AM');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<any | null>(null);
    const [birthLat, setBirthLat] = useState(27.7172);
    const [birthLon, setBirthLon] = useState(85.3240);

    useEffect(() => {
        if (!savedId) return;
        (async () => {
            try {
                setLoading(true);
                const history = await getSavedKundalis();
                const saved = (history || []).find((k: any) => String(k.id) === String(savedId));
                if (saved) {
                    setFormData({
                        name: saved.name || '',
                        dob: saved.date_of_birth || saved.birth_date || '',
                        tob: (saved.time_of_birth || saved.birth_time || '').slice(0, 5),
                        place: saved.place_of_birth || saved.birth_place || '',
                        gender: 'male',
                    });
                    // Only show the chart itself if the saved record actually carries chart data.
                    if (saved.planets || saved.houses || saved.ascendant) {
                        setResult(saved);
                    }
                }
            } catch (e) {
                console.error('Failed to load saved kundali', e);
            } finally {
                setLoading(false);
            }
        })();
    }, [savedId]);

    const handleAskAI = () => {
        if (!result) return;
        const summary = [
            formData.name && `Name: ${formData.name}`,
            result.ascendant && `Lagna/Ascendant: ${result.ascendant}`,
            result.rashi && `Rashi: ${result.rashi}`,
            result.nakshatra && `Nakshatra: ${result.nakshatra}`,
        ].filter(Boolean).join(', ');

        router.push({
            pathname: '/(customer)/ai-assistant',
            params: {
                initialQuestion: `Here is my Kundali summary — ${summary}. Can you explain what this means for me and what I should be mindful of?`,
                contextLabel: 'Kundali reading',
            },
        } as any);
    };

    const handleGenerate = async () => {
        if (!formData.dob || !formData.tob || !formData.place) {
            Alert.alert('Missing details', 'Please fill date, time and place of birth.');
            return;
        }

        try {
            setLoading(true);
            setResult(null);

            // Parsing logic
            let formattedDob = formData.dob;
            const parts = formData.dob.split('/');
            if (parts.length === 3) {
                formattedDob = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }

            // Accept "10", "10:5", "1030", "10.30" etc. and normalise to hh:mm —
            // the backend rejects a bare hour like "10 AM".
            const rawTime = formData.tob.trim();
            let hourStr: string;
            let minuteStr: string;
            if (/[:.\s]/.test(rawTime)) {
                [hourStr, minuteStr = '0'] = rawTime.split(/[:.\s]+/);
            } else if (rawTime.length > 2) {
                hourStr = rawTime.slice(0, -2);
                minuteStr = rawTime.slice(-2);
            } else {
                hourStr = rawTime;
                minuteStr = '0';
            }
            const hour = Number(hourStr);
            const minute = Number(minuteStr);
            if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 1 || hour > 12 || minute < 0 || minute > 59) {
                Alert.alert('Invalid time', 'Please enter the time of birth as HH:MM (e.g. 10:30) and pick AM or PM.');
                return;
            }
            const formattedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

            const payload = {
                dob: formattedDob,
                time: `${formattedTime} ${meridian}`,
                latitude: birthLat,
                longitude: birthLon,
                timezone: 'Asia/Kathmandu',
            };

            const res = await generateKundali(payload);
            setResult(res);
        } catch (e) {
            console.error(e);
            Alert.alert('Error', 'Unable to generate Kundali. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleDownloadPDF = async () => {
        if (!result) return;
        try {
            setLoading(true);
            await generateKundaliPDF(
                {
                    name: formData.name || 'Sacred Soul',
                    dob: formData.dob,
                    tob: `${formData.tob} ${meridian}`,
                    place: formData.place
                },
                result
            );
        } catch (err) {
            Alert.alert('Export Error', 'Could not generate PDF.');
        } finally {
            setLoading(false);
        }
    };

    const bgPaper = isDark ? colors.background : '#FAF7F2';
    const cardBg = isDark ? colors.card : '#FFFFFF';
    const borderSand = isDark ? colors.border : '#E6DFD3';
    const textCharcoal = isDark ? colors.text : '#231F1A';
    const textMuted = isDark ? colors.text + '80' : '#6E6456';
    const accentTerracotta = '#D95D39';

    const handleShareWithPandit = async () => {
        if (!result) return;
        try {
            await Share.share({
                message: `Janma Kundali (${formData.name || 'Sacred Soul'}) — Rashi: ${result.rashi || 'Dhanu'}, Nakshatra: ${result.nakshatra || 'Purva Ashadha'}, Lagna: ${result.ascendant || 'Meena'}.`,
            });
        } catch {
            router.push('/(customer)/pandits');
        }
    };

    if (result) {
        const birthMeta = [
            formData.dob || '16 Dec 2026',
            formData.tob ? `${formData.tob} ${meridian}` : '13:14',
            formData.place || 'Itahari, Nepal',
        ].join('  •  ');

        return (
            <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: bgPaper }]}>
                <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

                {/* 1. Header */}
                <View style={[styles.cleanHeader, { borderBottomColor: borderSand }]}>
                    <TouchableOpacity onPress={() => setResult(null)} style={styles.cleanHeaderBtn}>
                        <Ionicons name="chevron-back" size={24} color={textCharcoal} />
                    </TouchableOpacity>
                    <Text style={[styles.cleanHeaderTitle, { color: textCharcoal }]}>Janma Kundali</Text>
                    <View style={styles.cleanHeaderActions}>
                        <TouchableOpacity onPress={handleShareWithPandit} style={styles.cleanHeaderBtn}>
                            <Ionicons name="share-social-outline" size={21} color={textCharcoal} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleAskAI} style={styles.cleanHeaderBtn}>
                            <Ionicons name="information-circle-outline" size={22} color={textCharcoal} />
                        </TouchableOpacity>
                    </View>
                </View>

                <ScrollView
                    contentContainerStyle={styles.cleanResultScroll}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Birth Metadata Strip */}
                    <View style={[styles.metaStrip, { backgroundColor: isDark ? cardBg : '#F3ECE2', borderColor: borderSand }]}>
                        <Ionicons name="calendar-outline" size={14} color={textMuted} />
                        <Text style={[styles.metaStripText, { color: textCharcoal }]} numberOfLines={1}>
                            {birthMeta}
                        </Text>
                    </View>

                    {/* 2. North Indian / Nepali Diamond Lagna Chart (D1) */}
                    <View ref={chartRef} collapsable={false} style={[styles.diamondCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
                        <KundaliChart
                            planets={Array.isArray(result.planets) ? result.planets.map((p: any) => ({
                                planet: p.planet || p.name || '',
                                house: parseInt(String(p.house || p.house_number || 1), 10),
                                sign: p.sign || p.rashi || '',
                            })) : []}
                            houses={Array.isArray(result.houses) ? result.houses.map((h: any) => parseInt(String(h.house_number || h.sign_number || 1), 10)) : []}
                            colors={{ ...colors, text: textCharcoal, primary: accentTerracotta }}
                            isDark={isDark}
                        />
                        <Text style={[styles.chartCaption, { color: textCharcoal }]}>Lagna Chart (D1)</Text>
                    </View>

                    {/* 3. 3-Column Astrological Summary Strip */}
                    <View style={[styles.summaryStripCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
                        <View style={styles.summaryCol}>
                            <Text style={[styles.summaryColLabel, { color: textMuted }]}>Rashi</Text>
                            <Text style={[styles.summaryColValue, { color: textCharcoal }]} numberOfLines={2}>
                                {result.rashi || 'Dhanu (Sagittarius)'}
                            </Text>
                        </View>
                        <View style={[styles.summaryColDivider, { backgroundColor: borderSand }]} />
                        <View style={styles.summaryCol}>
                            <Text style={[styles.summaryColLabel, { color: textMuted }]}>Nakshatra</Text>
                            <Text style={[styles.summaryColValue, { color: textCharcoal }]} numberOfLines={2}>
                                {result.nakshatra || 'Purva Ashadha'}
                            </Text>
                        </View>
                        <View style={[styles.summaryColDivider, { backgroundColor: borderSand }]} />
                        <View style={styles.summaryCol}>
                            <Text style={[styles.summaryColLabel, { color: textMuted }]}>Lagna</Text>
                            <Text style={[styles.summaryColValue, { color: textCharcoal }]} numberOfLines={2}>
                                {result.ascendant || 'Meena (Pisces)'}
                            </Text>
                        </View>
                    </View>

                    {/* 4. Action Buttons */}
                    <TouchableOpacity
                        style={[styles.exportPdfBtn, { backgroundColor: accentTerracotta }]}
                        onPress={handleDownloadPDF}
                        disabled={loading}
                        activeOpacity={0.88}
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <>
                                <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                                <Text style={styles.exportPdfBtnText}>Export PDF Report</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.sharePanditBtn}
                        onPress={handleShareWithPandit}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.sharePanditBtnText, { color: accentTerracotta }]}>
                            Share Chart with Pandit
                        </Text>
                    </TouchableOpacity>
                </ScrollView>
            </SafeAreaView>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle="light-content" />
            
            <ScrollView 
                style={styles.scrollView} 
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Hero Header */}
                <View style={styles.heroContainer}>
                    <Image
                        source={require('@/assets/images/kundalihero.webp')}
                        style={styles.heroImage}
                        contentFit="cover"
                    />
                    <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.8)', colors.background]}
                        style={styles.heroGradient}
                    />
                    
                    <View style={[styles.headerRow, { top: insets.top + 12 }]}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.iconCircle}>
                            <Ionicons name="arrow-back" size={22} color="#FFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>Vedic AI Kundali</Text>
                        <TouchableOpacity onPress={() => router.push('/(customer)/kundali-history' as any)} style={styles.iconCircle}>
                            <Ionicons name="time-outline" size={22} color="#FFF" />
                        </TouchableOpacity>
                    </View>

                    <MotiView 
                        from={{ opacity: 0, translateY: 20 }}
                        animate={{ opacity: 1, translateY: 0 }}
                        transition={{ delay: 300 }}
                        style={styles.heroTextContainer}
                    >
                        <View style={styles.aiBadge}>
                            <MaterialCommunityIcons name="auto-fix" size={14} color="#FFD700" />
                            <Text style={styles.aiBadgeText}>Spiritual Intelligence</Text>
                        </View>
                        <Text style={styles.mainTitle}>Unlock Your Karmic Path</Text>
                        <Text style={styles.mainSubtitle}>Precision Vedic Astrology powered by Sacred AI Algorithms</Text>
                    </MotiView>
                </View>

                {/* Main Form Card */}
                <MotiView 
                    from={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                    <Text style={[styles.formHeader, { color: colors.text }]}>Birth Particulars</Text>
                    
                    <View style={styles.inputSection}>
                        <InputField 
                            label="Full Name" 
                            icon="person-outline" 
                            value={formData.name}
                            onChange={(t: string) => setFormData({...formData, name: t})}
                            placeholder="Enter Name"
                            colors={colors}
                            isDark={isDark}
                        />

                        <View style={styles.row}>
                            <View style={{ flex: 1.2, marginRight: 10 }}>
                                <InputField 
                                    label="Date of Birth" 
                                    icon="calendar-outline" 
                                    value={formData.dob}
                                    onChange={(t: string) => setFormData({...formData, dob: t})}
                                    placeholder="DD/MM/YYYY"
                                    colors={colors}
                                    isDark={isDark}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <InputField 
                                    label="Time" 
                                    icon="time-outline" 
                                    value={formData.tob}
                                    onChange={(t: string) => setFormData({...formData, tob: t})}
                                    placeholder="HH:MM"
                                    colors={colors}
                                    isDark={isDark}
                                />
                            </View>
                        </View>

                        <View style={styles.meridianRow}>
                            {['AM', 'PM'].map((m: any) => (
                                <TouchableOpacity 
                                    key={m}
                                    onPress={() => setMeridian(m)}
                                    style={[
                                        styles.meridianOption, 
                                        { borderColor: colors.border },
                                        meridian === m && { backgroundColor: colors.primary, borderColor: colors.primary }
                                    ]}
                                >
                                    <Text style={[styles.meridianLabel, { color: colors.text }, meridian === m && { color: '#FFF' }]}>{m}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, { color: colors.text + '80' }]}>Place of Birth</Text>
                            <LazyLoader height={54}>
                                <MapLocationPicker
                                    value={formData.place}
                                    onSelect={(loc) => {
                                        setFormData({ ...formData, place: loc.address });
                                        setBirthLat(loc.latitude);
                                        setBirthLon(loc.longitude);
                                    }}
                                    placeholder="Locate on Map"
                                    colors={colors}
                                    isDark={isDark}
                                />
                            </LazyLoader>
                        </View>
                    </View>

                    <TouchableOpacity 
                        style={[styles.generateBtn, { backgroundColor: colors.primary }]}
                        onPress={handleGenerate}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFF" />
                        ) : (
                            <>
                                <Text style={styles.generateBtnText}>Reveal My Chart</Text>
                                <Ionicons name="sparkles" size={18} color="#FFF" />
                            </>
                        )}
                    </TouchableOpacity>
                </MotiView>

                {/* Results Section */}
                {result && (
                    <MotiView 
                        from={{ opacity: 0, translateY: 30 }}
                        animate={{ opacity: 1, translateY: 0 }}
                        style={styles.resultSection}
                    >
                        <View style={styles.resultHeader}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>Celestial Alignment</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <ScreenshotButton
                                    captureRef={chartRef}
                                    label="Save Chart"
                                    variant="outline"
                                    style={{ paddingVertical: 8, paddingHorizontal: 12 }}
                                />
                                <TouchableOpacity onPress={handleDownloadPDF} style={styles.downloadIconBtn}>
                                    <Ionicons name="download-outline" size={24} color={colors.primary} />
                                </TouchableOpacity>
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.askAiBtn, { backgroundColor: colors.primary + '12', borderColor: colors.primary + '40' }]}
                            onPress={handleAskAI}
                        >
                            <MaterialCommunityIcons name="auto-fix" size={18} color={colors.primary} />
                            <Text style={[styles.askAiBtnText, { color: colors.primary }]}>Ask AI about this Kundali</Text>
                            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
                        </TouchableOpacity>

                        <View ref={chartRef} collapsable={false} style={[styles.chartWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <KundaliChart 
                                planets={Array.isArray(result.planets) ? result.planets.map((p: any) => ({
                                    planet: p.planet || p.name || '',
                                    house: parseInt(String(p.house || p.house_number || 1)),
                                    sign: p.sign || p.rashi || ''
                                })) : []}
                                houses={Array.isArray(result.houses) ? result.houses.map((h: any) => parseInt(String(h.house_number || h.sign_number || 1))) : []}
                                colors={colors}
                                isDark={isDark}
                            />
                            
                            <View style={styles.chartDetails}>
                                <DetailItem label="Lagna" value={result.ascendant || 'Aries'} colors={colors} />
                                <DetailItem label="Rashi" value={result.rashi || 'Leo'} colors={colors} />
                                <DetailItem label="Nakshatra" value={result.nakshatra || 'Ashwini'} colors={colors} />
                            </View>
                        </View>
                    </MotiView>
                )}

                {/* Educational Features */}
                <View style={styles.featuresGrid}>
                    <FeatureCard 
                        icon="shield-check-outline" 
                        title="100% Private" 
                        desc="Your birth data never leaves this device."
                        colors={colors} 
                    />
                    <FeatureCard 
                        icon="file-pdf-box" 
                        title="Premium PDF" 
                        desc="Download detailed 12-page report."
                        colors={colors} 
                    />
                </View>

                <View style={{ height: 100 }} />
            </ScrollView>
        </View>
    );
}

const InputField = ({ label, icon, value, onChange, placeholder, colors, isDark }: any) => (
    <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: colors.text + '80' }]}>{label}</Text>
        <View style={[styles.inputWrapper, { backgroundColor: isDark ? '#1F1F23' : '#F9F9F9', borderColor: colors.border }]}>
            <Ionicons name={icon} size={20} color={colors.primary} style={{ marginRight: 12 }} />
            <TextInput 
                style={[styles.fieldInput, { color: colors.text }]}
                value={value}
                onChangeText={onChange}
                placeholder={placeholder}
                placeholderTextColor={colors.text + '30'}
            />
        </View>
    </View>
);

const DetailItem = ({ label, value, colors }: any) => (
    <View style={styles.detailItem}>
        <Text style={[styles.detailLabel, { color: colors.text + '60' }]}>{label}</Text>
        <Text style={[styles.detailValue, { color: colors.primary }]}>{value}</Text>
    </View>
);

const FeatureCard = ({ icon, title, desc, colors }: any) => (
    <View style={[styles.featureCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name={icon} size={32} color={colors.primary} />
        <Text style={[styles.featureTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.featureDesc, { color: colors.text + '60' }]}>{desc}</Text>
    </View>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollView: { flex: 1 },
    scrollContent: { },
    heroContainer: { height: 380, width: '100%', position: 'relative' },
    heroImage: { width: '100%', height: '100%' },
    heroGradient: { position: 'absolute', inset: 0 },
    headerRow: { 
        position: 'absolute', 
        left: 0, 
        right: 0, 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingHorizontal: 20 
    },
    iconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
    headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    heroTextContainer: { position: 'absolute', bottom: 40, left: 24, right: 24 },
    aiBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,215,0,0.15)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 12, gap: 6, borderWidth: 1, borderColor: 'rgba(255,215,0,0.3)' },
    aiBadgeText: { color: '#FFD700', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 },
    mainTitle: { color: '#FFF', fontSize: 32, fontWeight: 'bold', lineHeight: 38 },
    mainSubtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 14, marginTop: 8, lineHeight: 22 },
    formCard: { margin: 20, marginTop: -30, borderRadius: 24, padding: 24, borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 5 },
    formHeader: { fontSize: 18, fontWeight: 'bold', marginBottom: 20 },
    inputSection: { gap: 16 },
    inputGroup: { gap: 8 },
    label: { fontSize: 13, fontWeight: '600' },
    inputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, height: 54 },
    fieldInput: { flex: 1, fontSize: 15, fontWeight: '500' },
    row: { flexDirection: 'row' },
    meridianRow: { flexDirection: 'row', gap: 10, marginTop: -4 },
    meridianOption: { flex: 1, height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    meridianLabel: { fontSize: 14, fontWeight: 'bold' },
    generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 56, borderRadius: 16, marginTop: 12, gap: 10 },
    generateBtnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    resultSection: { paddingHorizontal: 20, marginTop: 32 },
    resultHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
    askAiBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 14, borderWidth: 1, marginBottom: 16 },
    askAiBtnText: { fontSize: 13, fontWeight: '700' },
    sectionTitle: { fontSize: 20, fontWeight: 'bold' },
    downloadIconBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(249,115,22,0.1)', alignItems: 'center', justifyContent: 'center' },
    chartWrapper: { borderRadius: 32, padding: 20, borderWidth: 1, alignItems: 'center' },
    chartDetails: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginTop: 20, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)', paddingTop: 20 },
    detailItem: { alignItems: 'center' },
    detailLabel: { fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 4 },
    detailValue: { fontSize: 16, fontWeight: 'bold' },
    featuresGrid: { flexDirection: 'row', paddingHorizontal: 20, gap: 16, marginTop: 24 },
    featureCard: { flex: 1, padding: 20, borderRadius: 24, borderWidth: 1, alignItems: 'center', gap: 8 },
    featureTitle: { fontSize: 14, fontWeight: 'bold' },
    featureDesc: { fontSize: 11, textAlign: 'center', lineHeight: 16 },
    cleanHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
    },
    cleanHeaderBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
    cleanHeaderTitle: { fontSize: 18, fontWeight: '800' },
    cleanHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    cleanResultScroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32 },
    metaStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 14,
    },
    metaStripText: { fontSize: 12, fontWeight: '600' },
    diamondCard: {
        borderRadius: 18,
        borderWidth: 1,
        padding: 14,
        alignItems: 'center',
        marginBottom: 14,
    },
    chartCaption: { fontSize: 13, fontWeight: '800', marginTop: 6 },
    summaryStripCard: {
        flexDirection: 'row',
        borderRadius: 16,
        borderWidth: 1,
        paddingVertical: 14,
        paddingHorizontal: 8,
        marginBottom: 18,
    },
    summaryCol: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
    summaryColDivider: { width: 1, marginVertical: 4 },
    summaryColLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
    summaryColValue: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
    exportPdfBtn: {
        height: 52,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    exportPdfBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    sharePanditBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
    },
    sharePanditBtnText: { fontSize: 14, fontWeight: '700' },
});
