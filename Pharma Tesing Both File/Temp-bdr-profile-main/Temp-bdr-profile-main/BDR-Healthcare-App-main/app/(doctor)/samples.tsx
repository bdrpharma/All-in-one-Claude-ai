import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Screen from '@/src/components/Screen';
import Header from '@/src/components/Header';
import Loading from '@/src/components/Loading';
import CustomButton from '@/src/components/CustomButton';
import { EmptyState, SectionTitle } from '@/src/components/ui';
import { LocalOnlyNote, SampleRequestCard, SAMPLE_STATUS, STATUS_ORDER } from '@/src/components/samples/SampleBits';
import { useSampleRequests } from '@/src/hooks/useSampleRequests';
import { colors } from '@/src/constants/colors';
import type { SampleStatus } from '@/src/types/sampleRequest';

// Request for Samples - module home.
export default function SamplesHome() {
  const router = useRouter();
  const { requests, loading, error, reload } = useSampleRequests();

  const openForm = () => router.push('/(doctor)/sample-request-form');
  const openList = (tab: SampleStatus) => router.push({ pathname: '/(doctor)/my-sample-requests', params: { tab } });

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Request for Samples" />
      <ScrollView contentContainerStyle={s.content}>
        <LinearGradient colors={[colors.primary, '#2F8FEA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
          <View style={s.heroIcon}><Ionicons name="flask" size={30} color={colors.primary} /></View>
          <Text style={s.heroTitle}>Medicine Samples</Text>
          <Text style={s.heroText}>Request medicine samples for your practice and track every request.</Text>
          <Pressable style={({ pressed }) => [s.cta, pressed && { opacity: 0.88 }]} onPress={openForm} accessibilityRole="button" testID="samples-request">
            <MaterialCommunityIcons name="pill" size={24} color={colors.primary} />
            <Text style={s.ctaText}>Request Medicine Sample</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>
        </LinearGradient>

        <View style={{ marginTop: 14 }}><LocalOnlyNote /></View>

        <SectionTitle title="Request Status" />
        <View style={s.stats}>
          {STATUS_ORDER.map((key) => {
            const st = SAMPLE_STATUS[key];
            return (
              <Pressable key={key} style={({ pressed }) => [s.stat, pressed && { opacity: 0.85 }]} onPress={() => openList(key)} accessibilityRole="button" testID={`samples-stat-${key}`}>
                <View style={[s.statIcon, { backgroundColor: st.bg }]}><Ionicons name={st.icon} size={18} color={st.color} /></View>
                <Text style={s.statCount}>{requests.filter((r) => r.status === key).length}</Text>
                <Text style={s.statLabel}>{st.tab}</Text>
              </Pressable>
            );
          })}
        </View>

        <SectionTitle title="Recent Requests" action="My Sample Requests" onAction={() => openList('pending')} />
        {requests.length ? (
          <View style={{ gap: 12 }}>
            {requests.slice(0, 3).map((r) => (
              <SampleRequestCard key={r.id} request={r} onPress={() => router.push({ pathname: '/(doctor)/sample-request-details', params: { id: r.id } })} />
            ))}
          </View>
        ) : (
          <EmptyState
            icon="flask-outline"
            title={error || 'No sample requests yet'}
            message={error ? undefined : 'Your medicine sample requests will appear here.'}
            action={error ? <CustomButton title="Try Again" onPress={reload} /> : undefined}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  hero: { borderRadius: 18, padding: 18, alignItems: 'center' },
  heroIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: '#fff', fontSize: 19, fontWeight: '900', marginTop: 12 },
  heroText: { color: 'rgba(255,255,255,0.92)', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 5, maxWidth: 290 },
  cta: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, minHeight: 56, marginTop: 16 },
  ctaText: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.text },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#EEF2F7', alignItems: 'center', paddingVertical: 12 },
  statIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  statCount: { fontSize: 18, fontWeight: '900', color: colors.text, marginTop: 6 },
  statLabel: { fontSize: 11.5, color: colors.muted, fontWeight: '600', marginTop: 1 },
});
