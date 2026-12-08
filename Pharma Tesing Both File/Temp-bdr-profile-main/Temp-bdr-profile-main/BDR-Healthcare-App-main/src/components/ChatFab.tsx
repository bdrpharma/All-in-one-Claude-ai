import React from 'react';
import { TouchableOpacity, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '@/src/constants/colors';

/** Floating button that opens the AI assistant. Place it as the last child inside <Screen>. */
export default function ChatFab({ label }: { label?: string } = {}) {
  const router = useRouter();
  return (
    <TouchableOpacity
      style={[s.fab, !!label && s.pill]}
      activeOpacity={0.85}
      onPress={() => router.push('/support/chatbot')}
      accessibilityRole="button"
      accessibilityLabel="Open BDR Healthcare assistant"
      testID="chat-fab"
    >
      <Ionicons name="chatbubble-ellipses" size={label ? 20 : 26} color="#ffffff" />
      {label ? <Text style={s.label}>{label}</Text> : null}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#123A67',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    zIndex: 20,
  },
  // optional text label, e.g. "Ask BDR" on the doctor home
  pill: { width: 'auto' as any, height: 48, borderRadius: 24, paddingHorizontal: 16, flexDirection: 'row', gap: 8 },
  label: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
