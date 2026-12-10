import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Screen from '@/src/components/Screen';
import Loading from '@/src/components/Loading';
import ChatFab from '@/src/components/ChatFab';
import { colors, shadow } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';
import { supabase } from '@/src/lib/supabase';
import { signedStorageUrl } from '@/src/services/storageService';
import { fetchDoctorUpdates, fetchZoneName, DoctorUpdate } from '@/src/services/doctorContentService';

// Doctor Home – approved doctor dashboard (reference screen 8).

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const QUICK: { key: string; label: string; icon: IconName; color: string; bg: string; path: string }[] = [
  { key: 'guidelines', label: 'Guidelines', icon: 'clipboard-outline', color: colors.primary, bg: '#EEF5FF', path: '/(doctor)/guidelines' },
  { key: 'learning', label: 'Learning Centre', icon: 'school-outline', color: colors.green, bg: '#ECF9F1', path: '/(doctor)/resources' },
  { key: 'resources', label: 'Medical Resources', icon: 'medkit-outline', color: colors.purple, bg: '#F4F0FF', path: '/(user)/medicines' },
  { key: 'programs', label: 'CMS Program', icon: 'layers-outline', color: colors.orange, bg: '#FFF5EA', path: '/(doctor)/cms-programs' },
];

const UPDATE_STYLE: Record<DoctorUpdate['kind'], { icon: IconName; color: string; bg: string; path: string }> = {
  guideline: { icon: 'document-text', color: colors.orange, bg: colors.orangeSoft, path: '/(doctor)/guidelines' },
  resource: { icon: 'easel', color: colors.teal, bg: colors.tealSoft, path: '/(doctor)/resources' },
  notification: { icon: 'notifications', color: colors.primary, bg: colors.primarySoft, path: '/(doctor)/notifications' },
};

const titleCase = (v: string) => v.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
function displayName(raw?: string | null) {
  const n = titleCase(String(raw || '').replace(/^\s*dr\.?\s*/i, '').trim());
  return n ? `Dr. ${n}` : 'Doctor';
}

export default function DoctorHomeScreen() {
  const router = useRouter();
  // The logged-in doctor is ONLY the id saved at login (persisted across refresh);
  // a doctorId in the URL is ignored, so editing the URL can never open another account.
  const { doctorId, profileLoaded, userProfile, setDoctorId } = useAuthContext();

  const [doctor, setDoctor] = useState<any>(null);
  const [zone, setZone] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [updates, setUpdates] = useState<DoctorUpdate[]>([]);
  const [newCount, setNewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  // Set once we send a non-approved doctor to the review screen, so clearing the
  // saved login does not re-run this check and redirect a second time.
  const leaving = useRef(false);

  const load = useCallback(async () => {
    if (!profileLoaded || leaving.current) return; // wait until the saved login is restored
    if (!doctorId) {
      // (user)/home and (doctor)/home share the web URL /home: hand off to whoever is logged in.
      router.replace(userProfile?.id ? '/(user)/home' : '/(auth)/login');
      return;
    }
    try {
      setFailed(false);
      const { data, error } = await supabase.from('doctors').select('*').eq('id', Number(doctorId)).maybeSingle();
      if (error) throw error;
      const status = String(data?.status ?? '').trim().toLowerCase();
      if (!data || (status !== 'approved' && status !== 'verified')) {
        // Only approved doctors may use the dashboard; everyone else sees the review status.
        leaving.current = true;
        if (data?.mobile) router.replace({ pathname: '/(auth)/pending-review', params: { phone: String(data.mobile), name: data.name || '' } });
        else router.replace('/(auth)/login');
        setDoctorId(null);
        return;
      }
      setDoctor(data);
      const [z, p, u] = await Promise.all([
        fetchZoneName(data.zone_id).catch(() => ''),
        signedStorageUrl(data.profile_photo_url).catch(() => null),
        fetchDoctorUpdates(4).catch(() => ({ updates: [], newNotifications: 0 })),
      ]);
      setZone(z);
      setPhoto(p);
      setUpdates(u.updates);
      setNewCount(u.newNotifications);
    } catch (e) {
      console.error('Doctor home load failed:', e);
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [doctorId, profileLoaded, userProfile?.id]);

  useEffect(() => {
    setDoctor(null); // never keep a previous account's data on screen
    load();
  }, [load]);

  const go = (path: string) => router.push(path as any);

  if (loading && !failed) return <Loading />;

  if (!doctor) {
    return (
      <Screen>
        <View style={s.fail}>
          <Ionicons name="cloud-offline-outline" size={56} color={colors.primary} />
          <Text style={s.failTitle}>Unable to load your dashboard</Text>
          <Text style={s.failText}>Please check your internet connection and try again.</Text>
          <Pressable style={s.retry} onPress={() => { setLoading(true); load(); }}>
            <Text style={s.retryText}>Try Again</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const specialization = String(doctor.specialization || doctor.speciality || '').trim();
  const meta = [specialization && specialization.length > 2 ? titleCase(specialization) : '', zone ? `${zone} Zone` : ''].filter(Boolean);

  return (
    <Screen>
      {/* Top bar: logo, notifications bell with count, profile photo */}
      <View style={s.top}>
        <Image source={require('../../assets/images/logo.png')} style={s.logo} resizeMode="contain" />
        <View style={s.topRight}>
          <Pressable onPress={() => go('/(doctor)/notifications')} style={s.bell} hitSlop={8} testID="doctor-bell" accessibilityLabel="Notifications">
            <Ionicons name="notifications-outline" size={25} color={colors.text} />
            {newCount > 0 ? (
              <View style={s.bellBadge}><Text style={s.bellBadgeText}>{newCount > 9 ? '9+' : newCount}</Text></View>
            ) : null}
          </Pressable>
          <Pressable onPress={() => go('/(doctor)/profile')} testID="doctor-avatar" accessibilityLabel="My profile">
            {/* initial shows until (or instead of) the private photo loading */}
            <View style={[s.avatar, s.avatarFallback]}>
              <Text style={s.avatarText}>{displayName(doctor.name).replace('Dr. ', '').charAt(0)}</Text>
              {photo ? <Image source={{ uri: photo }} style={s.avatarImg} /> : null}
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <Text style={s.hello} testID="doctor-hello">Hello {displayName(doctor.name)}</Text>
        {meta.length ? <Text style={s.meta}>{meta.join('  |  ')}</Text> : null}

        {/* Banner */}
        <LinearGradient colors={['#0B6BD3', '#1E88E5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.banner}>
          <View style={{ flex: 1 }}>
            <Text style={s.bannerTitle}>Latest Clinical Guidelines</Text>
            <Text style={s.bannerText}>Stay updated with the latest medical guidelines</Text>
            <Pressable style={s.bannerBtn} onPress={() => go('/(doctor)/guidelines')} testID="doctor-banner-view">
              <Text style={s.bannerBtnText}>View Now</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.primary} />
            </Pressable>
          </View>
          <View style={s.bannerArt}>
            <MaterialCommunityIcons name="stethoscope" size={64} color="rgba(255,255,255,0.92)" />
          </View>
        </LinearGradient>

        {/* Quick access */}
        <Text style={s.section}>Quick Access</Text>
        <View style={s.grid}>
          {QUICK.map((q) => (
            <Pressable key={q.key} style={({ pressed }) => [s.tile, { backgroundColor: q.bg }, pressed && { opacity: 0.85 }]} onPress={() => go(q.path)} testID={`quick-${q.key}`}>
              <View style={[s.tileIcon, { backgroundColor: q.color }]}>
                <Ionicons name={q.icon} size={20} color="#fff" />
              </View>
              <Text style={s.tileText}>{q.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Request for Samples */}
        <Pressable style={({ pressed }) => [s.samples, pressed && { opacity: 0.85 }]} onPress={() => go('/(doctor)/samples')} accessibilityRole="button" testID="quick-samples">
          <View style={[s.tileIcon, { backgroundColor: colors.teal }]}>
            <Ionicons name="flask-outline" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.samplesTitle}>Request for Samples</Text>
            <Text style={s.samplesSub}>Request and track medicine samples</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.teal} />
        </Pressable>

        {/* Latest updates */}
        <View style={s.sectionRow}>
          <Text style={[s.section, { marginTop: 0, marginBottom: 0 }]}>Latest Updates</Text>
          <Pressable onPress={() => go('/(doctor)/notifications')} hitSlop={8} testID="doctor-see-all">
            <Text style={s.seeAll}>See All</Text>
          </Pressable>
        </View>
        {updates.length ? (
          updates.map((u) => {
            const st = UPDATE_STYLE[u.kind];
            return (
              <Pressable key={u.key} style={({ pressed }) => [s.update, { borderLeftColor: st.color }, pressed && { opacity: 0.85 }]} onPress={() => go(st.path)} testID={`update-${u.key}`}>
                <View style={[s.updateIcon, { backgroundColor: st.bg }]}>
                  <Ionicons name={st.icon} size={18} color={st.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.updateTitle} numberOfLines={1}>{u.title}</Text>
                  {u.subtitle ? <Text style={s.updateSub} numberOfLines={1}>{u.subtitle}</Text> : null}
                </View>
                {u.isNew ? <View style={s.newBadge}><Text style={s.newText}>New</Text></View> : null}
              </Pressable>
            );
          })
        ) : (
          <View style={s.empty}>
            <Ionicons name="newspaper-outline" size={26} color={colors.muted} />
            <Text style={s.emptyText}>No updates yet. New guidelines and announcements will appear here.</Text>
          </View>
        )}
      </ScrollView>
      <ChatFab label="Ask BDR" />
    </Screen>
  );
}

const s = StyleSheet.create({
  top: { height: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, backgroundColor: '#fff' },
  logo: { width: 92, height: 40 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  bell: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  bellBadge: { position: 'absolute', top: 0, right: 0, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: '#fff' },
  bellBadgeText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
  avatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: colors.primarySoft },
  avatarFallback: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  avatarText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  content: { paddingHorizontal: 16, paddingBottom: 96, backgroundColor: '#fff', flexGrow: 1 },
  hello: { fontSize: 21, fontWeight: '800', color: colors.text, marginTop: 6 },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  banner: { flexDirection: 'row', borderRadius: 16, padding: 18, marginTop: 16, overflow: 'hidden', minHeight: 124 },
  bannerTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  bannerText: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, marginTop: 5, lineHeight: 17, maxWidth: 190 },
  bannerBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, marginTop: 12 },
  bannerBtnText: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },
  bannerArt: { width: 96, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 22, marginBottom: 12 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 12 },
  seeAll: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tile: { width: '48.3%', borderRadius: 14, paddingVertical: 16, alignItems: 'center', gap: 10 },
  tileIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 13, fontWeight: '600', color: colors.text },
  samples: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 14, marginTop: 12, backgroundColor: colors.tealSoft },
  samplesTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  samplesSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  update: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderLeftWidth: 3, borderWidth: 1, borderColor: '#EEF2F7', ...shadow },
  updateIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  updateTitle: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  updateSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  newBadge: { backgroundColor: colors.danger, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  newText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  empty: { alignItems: 'center', padding: 20, gap: 8, backgroundColor: colors.bg, borderRadius: 12 },
  emptyText: { color: colors.muted, fontSize: 12.5, textAlign: 'center' },
  fail: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  failTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 14, textAlign: 'center' },
  failText: { fontSize: 13.5, color: colors.muted, textAlign: 'center', marginTop: 8 },
  retry: { backgroundColor: colors.primary, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 10, marginTop: 18 },
  retryText: { color: '#fff', fontWeight: '800' },
});
