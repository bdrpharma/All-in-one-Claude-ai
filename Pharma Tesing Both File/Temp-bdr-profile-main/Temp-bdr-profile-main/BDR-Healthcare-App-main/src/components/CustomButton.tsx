import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle, StyleProp, ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/src/constants/colors';

type Variant = 'primary' | 'outline' | 'success' | 'danger' | 'ghost';

export default function CustomButton({ title, onPress, variant = 'primary', style, disabled, loading, icon, testID }: {
  title: string; onPress?: () => void; variant?: Variant; style?: StyleProp<ViewStyle>; disabled?: boolean; loading?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name']; testID?: string;
}) {
  const light = variant === 'outline' || variant === 'ghost';
  const fg = light ? (variant === 'ghost' ? colors.danger : colors.primary) : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      testID={testID}
      accessibilityRole="button"
      style={({ pressed }) => [s.base, s[variant], style, (disabled || loading) && { opacity: 0.6 }, pressed && { opacity: 0.85 }]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={s.inner}>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={[s.text, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  primary: { backgroundColor: colors.primary },
  success: { backgroundColor: colors.green },
  danger: { backgroundColor: colors.danger },
  outline: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.primary },
  ghost: { backgroundColor: colors.dangerSoft },
  text: { fontWeight: '800', fontSize: 15 },
});
