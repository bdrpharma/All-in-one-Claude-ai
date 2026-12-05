import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Screen from '../../src/components/Screen';
import Loading from '../../src/components/Loading';
import ChatFab from '../../src/components/ChatFab';
import { Card, IconTile, MetaLine, PillButton, SearchBar, SectionTitle, Thumb, dateRange } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { useAuthContext } from '../../src/context/AuthContext';
import { getUserProfileById } from '../../src/services/userService';
import { fetchPrograms, type ProgramItem } from '../../src/services/contentService';

export default function UserHomeScreen() {
  const router = useRouter();
  const { userProfile, profileLoaded, setUserProfile, logout, doctorId } = useAuthContext();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Always load the LOGGED-IN user's row by the id saved at login
  // (never "latest user" and never a partial mobile match).
  const fetchUserData = async () => {
    if (!profileLoaded) return; // wait until the saved login is restored
    try {
      if (!userProfile?.id) {
        setProfile(null);
        // (user)/home and (doctor)/home share the web URL /home; on a page refresh hand off
        // to the screen of whoever is actually logged in instead of logging them out.
        router.replace(doctorId ? '/(doctor)/home' : '/(auth)/login');
        return;
      }

      const data = await getUserProfileById(userProfile.id, userProfile.mobile);
      if (!data) {
        // Saved login no longer matches a user row: sign out instead of showing anything.
        setProfile(null);
        await logout();
        router.replace('/(auth)/login');
        return;
      }

      setProfile(data);
      if (data.name !== userProfile.name || data.email !== userProfile.email) {
        setUserProfile({ id: Number(data.id), name: data.name ?? null, mobile: data.mobile ?? null, email: data.email ?? null });
      }
    } catch (err) {
      console.error('Error fetching user:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setProfile(null); // never keep a previous account's data on screen
    fetchUserData();
  }, [profileLoaded, userProfile?.id]);

  const [featured, setFeatured] = useState<ProgramItem | null>(null);
  useEffect(() => {
    fetchPrograms()
      .then((rows) => setFeatured(rows.find((p) => p.registrationOpen) || rows[0] || null))
      .catch((err) => console.error('Featured program error:', err));
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchUserData();
  };

  if (loading) return <Loading />;

  const fullName = profile?.name || userProfile?.name || 'User';
  const firstName = String(fullName).trim().split(/\s+/)[0];
  const initials = String(fullName).trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
  const place = [profile?.address, profile?.pin_code].filter(Boolean).join(' (') + (profile?.address && profile?.pin_code ? ')' : '');

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Greeting */}
        <View style={styles.topRow}>
          <Pressable style={styles.avatar} onPress={() => router.push('/(user)/profile')} accessibilityLabel="My profile">
            <Text style={styles.avatarText}>{initials || 'U'}</Text>
          </Pressable>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.hello} numberOfLines={1} testID="home-greeting">Hello, {firstName} 👋</Text>
            {place ? (
              <View style={styles.placeRow}>
                <Ionicons name="location-outline" size={13} color={colors.muted} />
                <Text style={styles.place} numberOfLines={1}>{place}</Text>
              </View>
            ) : null}
          </View>
          <Pressable style={styles.bell} onPress={() => router.push('/(user)/notifications')} accessibilityLabel="Notifications" testID="home-bell">
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
          </Pressable>
        </View>

        <SearchBar placeholder="Search for medicines..." onPress={() => router.push('/(user)/medicines')} testID="home-search" />

        {/* Hero */}
        <LinearGradient colors={[colors.primary, '#2F8BEA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Your Health{'\n'}Our Priority</Text>
            <Text style={styles.heroSub}>Better Health. Brighter Tomorrow.</Text>
          </View>
          <View style={styles.heroIcon}>
            <Ionicons name="heart-circle" size={50} color="#fff" />
          </View>
        </LinearGradient>

        {/* Quick services */}
        <SectionTitle title="Quick Services" />
        <View style={styles.grid}>
          {SERVICES.map((sv) => (
            <Pressable key={sv.label} style={({ pressed }) => [styles.service, pressed && { opacity: 0.8 }]} onPress={() => router.push(sv.path as any)} testID={`service-${sv.label}`}>
              <IconTile name={sv.icon} color={sv.color} bg={sv.bg} size={50} iconSize={24} />
              <Text style={styles.serviceLabel}>{sv.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Featured program (live data) */}
        {featured ? (
          <>
            <SectionTitle title="Featured Program" action="View all" onAction={() => router.push('/(user)/programs')} />
            <Card onPress={() => router.push({ pathname: '/(user)/program-details', params: { id: String(featured.id) } })} style={styles.featured} testID="featured-program">
              <Thumb uri={featured.image} icon="fitness-outline" size={76} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.featuredTitle} numberOfLines={2}>{featured.title}</Text>
                {dateRange(featured.startDate, featured.endDate) ? <MetaLine icon="calendar-outline" text={dateRange(featured.startDate, featured.endDate)} /> : null}
                {featured.zone ? <MetaLine icon="location-outline" text={featured.zone} /> : null}
                <View style={{ marginTop: 8 }}>
                  <PillButton title={featured.registrationOpen ? 'Join Now' : 'View'} onPress={() => router.push({ pathname: '/(user)/program-details', params: { id: String(featured.id) } })} />
                </View>
              </View>
            </Card>
          </>
        ) : null}

        {/* Health articles */}
        <Pressable style={styles.blogBanner} onPress={() => router.push('/(user)/blogs')}>
          <IconTile name="newspaper-outline" color={colors.green} bg="#fff" size={44} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.blogTitle}>Health Articles & Tips</Text>
            <Text style={styles.blogSub}>Read verified health updates</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.green} />
        </Pressable>
      </ScrollView>
      <ChatFab />
    </Screen>
  );
}

const SERVICES: { label: string; icon: any; color: string; bg: string; path: string }[] = [
  { label: 'Medicines', icon: 'medkit-outline', color: colors.green, bg: colors.greenLight, path: '/(user)/medicines' },
  { label: 'Nearby Stores', icon: 'location-outline', color: colors.primary, bg: colors.primarySoft, path: '/(user)/store-finder' },
  { label: 'Programs', icon: 'calendar-outline', color: colors.purple, bg: colors.purpleSoft, path: '/(user)/programs' },
  { label: 'Blogs', icon: 'book-outline', color: colors.pink, bg: colors.pinkSoft, path: '/(user)/blogs' },
  { label: 'Forms', icon: 'document-text-outline', color: colors.orange, bg: colors.orangeSoft, path: '/(user)/forms' },
  { label: 'Support', icon: 'headset-outline', color: colors.teal, bg: colors.tealSoft, path: '/support/support' },
];

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  topRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  hello: { fontSize: 18, fontWeight: '900', color: colors.text },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  place: { fontSize: 12, color: colors.muted, flexShrink: 1 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 18, marginTop: 14, minHeight: 120 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '900', lineHeight: 26 },
  heroSub: { color: '#DCEBFF', fontSize: 12, marginTop: 8 },
  heroIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  service: { width: '31.5%', backgroundColor: '#fff', borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#EEF2F7' },
  serviceLabel: { fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 8, textAlign: 'center' },
  featured: { flexDirection: 'row', alignItems: 'center' },
  featuredTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  blogBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.greenLight, borderRadius: 16, padding: 14, marginTop: 18 },
  blogTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  blogSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
});
