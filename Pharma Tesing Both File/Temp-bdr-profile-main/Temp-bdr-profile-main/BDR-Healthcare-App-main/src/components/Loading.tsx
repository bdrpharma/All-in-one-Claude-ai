import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@/src/constants/colors';
export default function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}
