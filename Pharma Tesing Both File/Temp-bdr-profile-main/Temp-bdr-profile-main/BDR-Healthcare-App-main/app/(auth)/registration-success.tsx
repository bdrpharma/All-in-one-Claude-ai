import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import CustomButton from '@/src/components/CustomButton';
import Screen from '@/src/components/Screen';
import { colors } from '@/src/constants/colors';

export default function Success() {
  const r = useRouter();
  return (
    <Screen nav={false} bg="#fff">
      <View style={s.root}>
        <View style={s.ring}>
          <View style={s.circle}>
            <Ionicons name="checkmark" size={52} color="#fff" />
          </View>
        </View>
        <Text style={s.title}>Welcome to BDR!</Text>
        <Text style={s.sub}>Your account has been created successfully.</Text>
        <Text style={s.sub2}>Let's start your health journey together.</Text>
        <CustomButton title="Go to Home" onPress={() => r.replace('/(user)/home')} style={{ alignSelf: 'stretch', marginTop: 28 }} />
        <View style={s.art}>
          <Ionicons name="leaf" size={44} color="#BFE8CF" />
          <View style={s.people}>
            <Ionicons name="happy-outline" size={46} color={colors.primary} />
            <Ionicons name="heart" size={30} color={colors.pink} />
            <Ionicons name="happy-outline" size={46} color={colors.green} />
          </View>
          <Ionicons name="leaf" size={44} color="#BFE8CF" style={{ transform: [{ scaleX: -1 }] }} />
        </View>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  ring: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.greenLight, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '900', color: colors.text, marginTop: 24 },
  sub: { color: colors.muted, marginTop: 10, textAlign: 'center' },
  sub2: { color: colors.muted, marginTop: 4, textAlign: 'center' },
  art: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 48, gap: 10 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
