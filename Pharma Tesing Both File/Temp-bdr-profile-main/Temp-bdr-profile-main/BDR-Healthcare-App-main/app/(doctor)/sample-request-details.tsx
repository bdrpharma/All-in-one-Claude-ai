import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import Header from '@/src/components/Header';
import Loading from '@/src/components/Loading';
import CustomButton from '@/src/components/CustomButton';
import { Badge, Card, EmptyState } from '@/src/components/ui';
import { formatDateTime, PillTile, StatusBadge, StatusTimeline } from '@/src/components/samples/SampleBits';
import { useSampleRequests } from '@/src/hooks/useSampleRequests';
import { colors } from '@/src/constants/colors';

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}

// Sample Request Details: what was requested and where it is now.
export default function SampleRequestDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { requests, loading, error } = useSampleRequests();
  const request = requests.find((r) => r.id === id);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Sample Details" />
      {request ? (
        <ScrollView contentContainerStyle={s.content}>
          <Card style={s.head}>
            <PillTile size={68} />
            <Text style={s.name}>{request.medicineName}</Text>
            <Text style={s.date}>Requested: {formatDateTime(request.requestedAt)}</Text>
            <View style={s.badges}>
              <StatusBadge status={request.status} />
              {request.isExample ? <Badge text="Example" color={colors.muted} bg="#F1F4F8" /> : null}
            </View>
          </Card>
          <Card style={s.block}>
            <Text style={s.heading}>Request Information</Text>
            <Row label="Brand / Company" value={request.brandName || 'Not specified'} />
            <Row label="Quantity" value={String(request.quantity)} />
            <Row label="Remarks" value={request.remarks || 'None'} last />
          </Card>
          <Card style={s.block}>
            <Text style={[s.heading, { marginBottom: 16 }]}>Request Status</Text>
            <StatusTimeline request={request} />
          </Card>
        </ScrollView>
      ) : (
        <EmptyState
          icon="flask-outline"
          title={error || 'Request not found'}
          message="Open the request again from your list."
          action={<CustomButton title="My Sample Requests" onPress={() => router.replace('/(doctor)/my-sample-requests')} />}
        />
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  head: { alignItems: 'center', paddingVertical: 20 },
  name: { fontSize: 19, fontWeight: '900', color: colors.text, marginTop: 12, textAlign: 'center' },
  date: { fontSize: 13, color: colors.muted, marginTop: 4, textAlign: 'center' },
  badges: { flexDirection: 'row', gap: 6, marginTop: 10 },
  block: { padding: 16 },
  heading: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  label: { fontSize: 13, color: colors.muted },
  value: { flex: 1, fontSize: 13.5, fontWeight: '700', color: colors.text, textAlign: 'right' },
});
