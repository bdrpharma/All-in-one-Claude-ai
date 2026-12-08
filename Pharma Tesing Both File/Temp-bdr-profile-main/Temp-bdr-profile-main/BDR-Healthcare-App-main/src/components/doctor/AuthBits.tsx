import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '@/src/constants/colors';

/** Plain back chevron used on the doctor onboarding screens (no title bar, as in the reference). */
export function BackLink({ fallback = '/(auth)/role-selection' }: { fallback?: string }) {
  const router = useRouter();
  return (
    <View style={s.backRow}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback as any))}
        hitSlop={10}
        style={s.back}
        accessibilityLabel="Go back"
        testID="header-back"
      >
        <Ionicons name="chevron-back" size={24} color={colors.text} />
      </Pressable>
    </View>
  );
}

/** Soft blue circle with the doctor icon at the top of login / OTP. */
export function DoctorBadge({ size = 84 }: { size?: number }) {
  return (
    <View style={[s.badge, { width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name="medkit-outline" size={size * 0.42} color={colors.primary} />
      <View style={s.badgeDot}>
        <Ionicons name="person" size={size * 0.17} color="#fff" />
      </View>
    </View>
  );
}

/** Small Indian flag drawn with views (no image asset needed). */
export function IndiaFlag() {
  return (
    <View style={s.flag} accessibilityLabel="India">
      <View style={[s.stripe, { backgroundColor: '#FF9933' }]} />
      <View style={[s.stripe, { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }]}>
        <View style={s.chakra} />
      </View>
      <View style={[s.stripe, { backgroundColor: '#138808' }]} />
    </View>
  );
}

const s = StyleSheet.create({
  backRow: { height: 52, justifyContent: 'center', paddingHorizontal: 10 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  badgeDot: { position: 'absolute', right: '22%', bottom: '20%', width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.primarySoft },
  flag: { width: 24, height: 16, borderRadius: 2, overflow: 'hidden', borderWidth: 0.5, borderColor: '#D5DCE4' },
  stripe: { flex: 1 },
  chakra: { width: 4, height: 4, borderRadius: 2, borderWidth: 0.8, borderColor: '#000080' },
});
