import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import CustomButton from '@/src/components/CustomButton';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';
import * as DoctorService from '@/src/services/doctorService';

// Registration Submitted / Under Review (reference screen 7).
// Shown after submitting documents and whenever a pending doctor logs in.

/** "dr. anurag sharma" -> "Dr. Anurag" */
function greetingName(raw?: string | null) {
  const words = String(raw || '').replace(/^\s*dr\.?\s*/i, '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'Doctor';
  return `Dr. ${words[0].charAt(0).toUpperCase()}${words[0].slice(1)}`;
}

export default function PendingReview() {
  const router = useRouter();
  const p = useLocalSearchParams();
  const phone = String(p.phone ?? '');
  const { setRole } = useAuthContext();
  const [name, setName] = useState(String(p.name ?? ''));
  const [status, setStatus] = useState<string>('pending');
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    if (!/^\d{10}$/.test(phone)) return;
    setChecking(true);
    try {
      const d = await DoctorService.checkDoctorStatus(phone);
      if (d) {
        if (d.name) setName(d.name);
        setStatus(String(d.status ?? 'pending').trim().toLowerCase());
      }
    } catch {
      // keep showing "Under Review"
    } finally {
      setChecking(false);
    }
  }, [phone]);

  useEffect(() => { check(); }, [check]);

  const approved = status === 'approved' || status === 'verified';
  const rejected = status === 'rejected';
  const label = approved ? 'Approved' : rejected ? 'Needs Attention' : 'Under Review';
  const tint = approved ? colors.green : rejected ? colors.danger : colors.primary;

  const backToLogin = () => {
    setRole('doctor');
    router.replace('/(auth)/login');
  };

  return (
    <Screen nav={false} bg="#fff">
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.art}>
          <View style={s.halo} />
          <View style={s.paper}>
            <Ionicons name="document-text-outline" size={70} color={colors.primary} />
          </View>
          <View style={s.check}>
            <Ionicons name="checkmark" size={26} color="#fff" />
          </View>
        </View>

        <Text style={s.title}>Registration Submitted</Text>
        <Text style={s.thanks}>Thank you, {greetingName(name)}!</Text>
        <Text style={s.body}>
          {approved
            ? 'Your profile has been approved. Please log in again to open your doctor dashboard.'
            : rejected
              ? 'Some details could not be verified. Please contact BDR support for help with your application.'
              : 'Your registration has been submitted and is under review. You will be notified once your profile is approved.'}
        </Text>

        <View style={s.statusCard} testID="doctor-status">
          <Ionicons name={approved ? 'checkmark-circle-outline' : rejected ? 'alert-circle-outline' : 'time-outline'} size={30} color={tint} />
          <View style={{ flex: 1 }}>
            <Text style={s.statusLabel}>Current Status</Text>
            <Text style={[s.statusValue, { color: tint }]}>{label}</Text>
          </View>
          {checking ? <ActivityIndicator color={colors.primary} /> : null}
        </View>

        <View style={{ flex: 1, minHeight: 40 }} />
        <CustomButton title="Back to Login" variant="outline" onPress={backToLogin} style={s.btn} testID="back-to-login" />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 40, paddingBottom: 30, alignItems: 'center' },
  art: { width: 170, height: 170, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  halo: { position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: colors.primarySoft },
  paper: { width: 96, height: 116, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#CFE2F8' },
  check: { position: 'absolute', right: 30, bottom: 28, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  title: { fontSize: 24, fontWeight: '900', color: colors.text, textAlign: 'center' },
  thanks: { fontSize: 16, color: colors.text, marginTop: 14, fontWeight: '500' },
  body: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 22, marginTop: 14, maxWidth: 330 },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: 14, alignSelf: 'stretch', backgroundColor: '#F3F8FE', borderRadius: 14, paddingVertical: 16, paddingHorizontal: 18, marginTop: 30 },
  statusLabel: { fontSize: 12.5, color: colors.muted },
  statusValue: { fontSize: 19, fontWeight: '800', marginTop: 2 },
  btn: { alignSelf: 'stretch', minHeight: 52, borderColor: colors.border, borderWidth: 1 },
});
