import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthContext } from '@/src/context/AuthContext';
import { colors, shadow } from '@/src/constants/colors';
import Header from '@/src/components/Header';
import Screen from '@/src/components/Screen';

export default function Role() {
  const r = useRouter();
  const { setRole } = useAuthContext();
  const choose = (role: 'user' | 'doctor') => {
    setRole(role);
    r.push('/(auth)/login');
  };
  return (
    <Screen nav={false} bg="#fff">
      <Header title="" />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Welcome to BDR Healthcare</Text>
        <Text style={s.sub}>Choose how you want to continue</Text>

        <Pressable style={({ pressed }) => [s.card, pressed && s.pressed]} onPress={() => choose('user')} testID="role-user">
          <View style={[s.iconCircle, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="people" size={34} color={colors.primary} />
          </View>
          <Text style={s.cardTitle}>I am a User</Text>
          <Text style={s.desc}>For your health & wellness</Text>
        </Pressable>

        <Pressable style={({ pressed }) => [s.card, pressed && s.pressed]} onPress={() => choose('doctor')} testID="role-doctor">
          <View style={[s.iconCircle, { backgroundColor: colors.greenLight }]}>
            <Ionicons name="medkit" size={32} color={colors.green} />
          </View>
          <Text style={s.cardTitle}>I am a Doctor</Text>
          <Text style={s.desc}>For HCPs & Medical Professionals</Text>
        </Pressable>

        <View style={s.leafRow}>
          <Ionicons name="leaf" size={40} color="#BFE8CF" />
          <Ionicons name="leaf-outline" size={28} color="#CFEFDB" style={{ marginLeft: -8, marginTop: 14 }} />
        </View>
        <Text style={s.login}>
          Already have an account?{' '}
          <Text onPress={() => r.push('/(auth)/login')} style={s.link}>Login</Text>
        </Text>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 22, alignItems: 'center', flexGrow: 1 },
  title: { fontSize: 22, fontWeight: '900', color: colors.text, textAlign: 'center' },
  sub: { color: colors.muted, marginTop: 6, marginBottom: 26 },
  card: { width: '100%', backgroundColor: '#fff', borderRadius: 18, paddingVertical: 26, alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#EEF2F7', ...shadow },
  pressed: { transform: [{ scale: 0.98 }], borderColor: colors.primary },
  iconCircle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontWeight: '900', color: colors.text, fontSize: 17, marginTop: 12 },
  desc: { color: colors.muted, fontSize: 12, marginTop: 4 },
  leafRow: { flexDirection: 'row', alignSelf: 'flex-start', marginTop: 'auto', paddingTop: 20 },
  login: { marginTop: 8, color: colors.muted, fontSize: 13 },
  link: { color: colors.primary, fontWeight: '800' },
});
