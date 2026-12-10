import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import Loading from '@/src/components/Loading';
import CustomButton from '@/src/components/CustomButton';
import { Card } from '@/src/components/ui';
import { LocalOnlyNote, PillTile, StatusBadge } from '@/src/components/samples/SampleBits';
import { useSampleRequests } from '@/src/hooks/useSampleRequests';
import { colors } from '@/src/constants/colors';

// Confirmation after submitting a sample request.
export default function SampleRequestSuccess() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { requests, loading } = useSampleRequests();
  const request = requests.find((r) => r.id === id);

  if (loading) return <Loading />;

  return (
    <Screen nav={false}>
      <ScrollView contentContainerStyle={s.content}>
        {request ? (
          <>
            <View style={s.halo}><View style={s.check}><Ionicons name="checkmark" size={46} color="#fff" /></View></View>
            <Text style={s.title}>Request Submitted!</Text>
            <Text style={s.text}>Your medicine sample request has been submitted for admin approval.</Text>
            <Card style={s.card}>
              <PillTile />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.name}>{request.medicineName}</Text>
                <Text style={s.meta}>Quantity: {request.quantity}</Text>
                <StatusBadge status={request.status} />
              </View>
            </Card>
            <View style={s.note}><LocalOnlyNote /></View>
          </>
        ) : (
          <Text style={s.title}>Request not found</Text>
        )}
        <View style={s.actions}>
          <CustomButton title="View My Requests" onPress={() => router.replace({ pathname: '/(doctor)/my-sample-requests', params: { tab: 'pending' } })} testID="sample-view-requests" />
          <CustomButton title="Back to Home" variant="outline" onPress={() => router.dismissTo('/(doctor)/home')} testID="sample-back-home" />
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  halo: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.greenLight, alignItems: 'center', justifyContent: 'center' },
  check: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '900', color: colors.text, marginTop: 20, textAlign: 'center' },
  text: { fontSize: 14, color: colors.muted, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 300 },
  card: { alignSelf: 'stretch', flexDirection: 'row', gap: 12, marginTop: 22 },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  meta: { fontSize: 12.5, color: colors.muted },
  note: { alignSelf: 'stretch', marginTop: 14 },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 24 },
});
