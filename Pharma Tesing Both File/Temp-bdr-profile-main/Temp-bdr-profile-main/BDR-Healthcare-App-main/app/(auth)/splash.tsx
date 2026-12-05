import React, { useEffect } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { colors } from '@/src/constants/colors';

export default function Splash() {
  const r = useRouter();
  useEffect(() => {
    const t = setTimeout(() => r.replace('/(auth)/role-selection'), 1400);
    return () => clearTimeout(t);
  }, []);
  return (
    <LinearGradient colors={['#F7FBFF', '#E3F0FF']} style={s.root}>
      <View style={s.center}>
        <View style={s.logoCard}>
          <Image source={require('../../assets/images/logo.png')} style={s.logo} resizeMode="contain" />
        </View>
        <Text style={s.tag}>Better Health. Brighter Tomorrow.</Text>
        <Text style={s.trusted}>Your Trusted{'\n'}Healthcare Partner</Text>
      </View>
      <View style={s.footer}>
        <ActivityIndicator color={colors.primary} />
        <Text style={s.loading}>Loading...</Text>
      </View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logoCard: { backgroundColor: '#fff', borderRadius: 28, paddingVertical: 22, paddingHorizontal: 26, shadowColor: '#0B6BD3', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  logo: { width: 190, height: 84 },
  tag: { color: colors.muted, fontSize: 12, marginTop: 16, fontWeight: '600' },
  trusted: { fontSize: 20, color: colors.text, textAlign: 'center', marginTop: 56, fontWeight: '800', lineHeight: 28 },
  footer: { alignItems: 'center', paddingBottom: 48, gap: 8 },
  loading: { color: colors.muted, fontSize: 12 },
});
