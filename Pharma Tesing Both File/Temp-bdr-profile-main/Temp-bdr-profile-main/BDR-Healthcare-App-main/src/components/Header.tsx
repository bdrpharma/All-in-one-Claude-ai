import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '@/src/constants/colors';

export default function Header({ title, back = true, right, subtitle }: { title: string; back?: boolean; right?: React.ReactNode; subtitle?: string }) {
  const router = useRouter();
  // After a browser refresh there is no history: fall back to the start screen instead of doing nothing.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={s.row}>
      {back ? (
        <Pressable onPress={goBack} style={s.back} hitSlop={8} accessibilityLabel="Go back" testID="header-back">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
      ) : (
        <View style={s.side} />
      )}
      <View style={s.center}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      <View style={s.right}>{right}</View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  side: { width: 40 },
  center: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 1 },
  right: { width: 40, alignItems: 'flex-end' },
});
