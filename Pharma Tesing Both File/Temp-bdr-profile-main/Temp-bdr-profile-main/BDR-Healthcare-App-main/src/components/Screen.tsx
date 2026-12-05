import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, MAX_WIDTH } from '@/src/constants/colors';
import BottomNav from './BottomNav';

/** Page shell: safe area, phone-width column (centred on tablets/desktop) and the bottom navigation. */
export default function Screen({ children, nav = true, bg = colors.bg }: { children: React.ReactNode; nav?: boolean; bg?: string }) {
  return (
    <SafeAreaView style={[s.safe, { backgroundColor: bg }]} edges={['top', 'bottom']}>
      <View style={[s.column, { backgroundColor: bg }]}>
        <View style={s.main}>{children}</View>
        {nav && <BottomNav />}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#EDF2F8' },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  main: { flex: 1 },
});
