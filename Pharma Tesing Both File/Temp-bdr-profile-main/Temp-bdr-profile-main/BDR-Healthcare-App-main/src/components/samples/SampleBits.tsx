// Shared pieces of the Request for Samples screens.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Badge, Card, formatDate } from '@/src/components/ui';
import { colors } from '@/src/constants/colors';
import { SAMPLES_LOCAL_ONLY } from '@/src/services/sampleRequestService';
import type { SampleRequest, SampleStatus } from '@/src/types/sampleRequest';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const STATUS_ORDER: SampleStatus[] = ['pending', 'approved', 'rejected', 'delivered'];

export const SAMPLE_STATUS: Record<SampleStatus, { tab: string; label: string; icon: IconName; color: string; bg: string }> = {
  pending: { tab: 'Pending', label: 'Pending Approval', icon: 'time-outline', color: '#A86505', bg: colors.warningSoft },
  approved: { tab: 'Approved', label: 'Approved', icon: 'checkmark-circle-outline', color: '#1F8A4C', bg: colors.greenLight },
  rejected: { tab: 'Rejected', label: 'Rejected', icon: 'close-circle-outline', color: colors.danger, bg: colors.dangerSoft },
  delivered: { tab: 'Delivered', label: 'Delivered', icon: 'cube-outline', color: colors.primary, bg: colors.primarySoft },
};

export function formatDateTime(value: string) {
  const time = new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${formatDate(value)}, ${time.toUpperCase()}`;
}

export function PillTile({ size = 46 }: { size?: number }) {
  return (
    <View style={[s.pill, { width: size, height: size, borderRadius: size / 2 }]}>
      <MaterialCommunityIcons name="pill" size={size * 0.52} color={colors.primary} />
    </View>
  );
}

export function StatusBadge({ status }: { status: SampleStatus }) {
  const st = SAMPLE_STATUS[status];
  return <Badge text={st.label} color={st.color} bg={st.bg} />;
}

/** Tells the doctor that nothing is sent yet. Disappears when SAMPLES_LOCAL_ONLY is turned off. */
export function LocalOnlyNote() {
  if (!SAMPLES_LOCAL_ONLY) return null;
  return (
    <View style={s.note} testID="samples-local-note">
      <Ionicons name="information-circle" size={18} color={colors.primary} />
      <Text style={s.noteText}>Preview: requests are saved on this device only and are not sent to BDR yet.</Text>
    </View>
  );
}

export function SampleRequestCard({ request, onPress }: { request: SampleRequest; onPress: () => void }) {
  return (
    <Card style={s.card} onPress={onPress} testID="sample-request-card">
      <View style={s.cardTop}>
        <PillTile />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.name} numberOfLines={2}>{request.medicineName}</Text>
          {request.brandName ? <Text style={s.sub} numberOfLines={1}>{request.brandName}</Text> : null}
          <Text style={s.sub}>Quantity: {request.quantity}</Text>
          <Text style={s.sub}>Requested: {formatDate(request.requestedAt)}</Text>
        </View>
      </View>
      <View style={s.cardBottom}>
        <StatusBadge status={request.status} />
        {request.isExample ? <Badge text="Example" color={colors.muted} bg="#F1F4F8" /> : null}
        <View style={{ flex: 1 }} />
        <Text style={s.view}>View Details</Text>
        <Ionicons name="chevron-forward" size={15} color={colors.primary} />
      </View>
    </Card>
  );
}

type Step = { title: string; at: string | null; note?: string; rejected?: boolean };

function timelineSteps(r: SampleRequest): Step[] {
  const submitted: Step = { title: 'Request Submitted', at: r.requestedAt };
  if (r.status === 'rejected') return [submitted, { title: 'Request Rejected', at: r.rejectedAt, note: r.rejectionReason || undefined, rejected: true }];
  return [
    submitted,
    { title: 'Admin Approved', at: r.approvedAt },
    { title: 'Sample Assigned', at: r.assignedAt },
    { title: 'Delivered', at: r.deliveredAt },
  ];
}

export function StatusTimeline({ request }: { request: SampleRequest }) {
  const steps = timelineSteps(request);
  return (
    <View testID="sample-timeline">
      {steps.map((step, i) => {
        const done = !!step.at;
        const color = step.rejected ? colors.danger : done ? colors.primary : '#C3CFDC';
        const next = steps[i + 1];
        return (
          <View key={step.title} style={s.step}>
            <View style={s.rail}>
              <View style={[s.dot, { backgroundColor: color }]}>
                {done ? <Ionicons name={step.rejected ? 'close' : 'checkmark'} size={13} color="#fff" /> : null}
              </View>
              {next ? <View style={[s.line, { backgroundColor: next.at ? (next.rejected ? colors.danger : colors.primary) : '#DDE5EE' }]} /> : null}
            </View>
            <View style={[s.stepBody, !next && { paddingBottom: 0 }]}>
              <Text style={[s.stepTitle, !done && { color: colors.muted }, step.rejected && { color: colors.danger }]}>{step.title}</Text>
              <Text style={s.sub}>{step.at ? formatDateTime(step.at) : 'Pending...'}</Text>
              {step.note ? <Text style={s.stepNote}>{step.note}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  pill: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: 12, padding: 12 },
  noteText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: colors.primaryDark },
  card: { padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 3 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  view: { fontSize: 13, fontWeight: '800', color: colors.primary },
  step: { flexDirection: 'row' },
  rail: { width: 24, alignItems: 'center' },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1 },
  stepBody: { flex: 1, marginLeft: 12, paddingBottom: 22 },
  stepTitle: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  stepNote: { fontSize: 12.5, color: colors.text, marginTop: 4, lineHeight: 18 },
});
