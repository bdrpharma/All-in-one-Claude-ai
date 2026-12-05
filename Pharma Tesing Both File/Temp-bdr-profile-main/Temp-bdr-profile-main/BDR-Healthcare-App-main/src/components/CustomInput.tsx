import React from 'react';
import { View, Text, TextInput, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/src/constants/colors';

/** Labelled text field. `icon` adds the leading icon used in the reference design. */
export default function CustomInput({ label, placeholder, value, onChangeText, keyboardType, icon, maxLength, multiline, editable = true, error, style, autoCapitalize, testID }: {
  label?: string; placeholder?: string; value?: string; onChangeText?: (v: string) => void; keyboardType?: any;
  icon?: React.ComponentProps<typeof Ionicons>['name']; maxLength?: number; multiline?: boolean; editable?: boolean;
  error?: string; style?: StyleProp<ViewStyle>; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'; testID?: string;
}) {
  return (
    <View style={[s.wrap, style]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.box, multiline && s.boxMulti, !!error && s.boxError, !editable && s.boxDisabled]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} style={multiline ? { marginTop: 12 } : undefined} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9AA8B8"
          keyboardType={keyboardType}
          maxLength={maxLength}
          multiline={multiline}
          editable={editable}
          autoCapitalize={autoCapitalize}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[s.input, multiline && s.inputMulti]}
          testID={testID}
        />
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 },
  box: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#fff' },
  boxMulti: { alignItems: 'flex-start', minHeight: 96 },
  boxError: { borderColor: colors.danger },
  boxDisabled: { backgroundColor: '#F3F6FA' },
  input: { flex: 1, minHeight: 48, fontSize: 14, color: colors.black, outlineStyle: 'none' as any },
  inputMulti: { minHeight: 92, paddingTop: 12 },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
});
