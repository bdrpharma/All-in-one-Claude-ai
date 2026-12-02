import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/src/constants/colors';
import type { FieldValue, FormField } from '@/src/types/form';

type Props = {
  field: FormField;
  value: FieldValue;
  error?: string;
  onChange: (value: FieldValue) => void;
};

const KEYBOARD: Partial<Record<FormField['type'], any>> = {
  email: 'email-address',
  phone: 'phone-pad',
  number: 'numeric',
  date: 'number-pad',
};

// Inserts dashes while typing a date: 20260115 -> 2026-01-15
function maskDate(text: string) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

/** Renders one backend-defined form field (styles match CustomInput). */
export default function DynamicField({ field, value, error, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const label = (
    <Text style={s.label}>
      {field.label}
      {field.required ? <Text style={s.req}> *</Text> : null}
    </Text>
  );
  const options = field.options || [];

  let control: React.ReactNode;
  switch (field.type) {
    case 'dropdown':
      control = (
        <View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen(!open)}
            style={[s.input, s.select, error && s.inputError]}
          >
            <Text style={value ? s.selectText : s.placeholder}>
              {String(value || field.placeholder || 'Select an option')}
            </Text>
            <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
          </Pressable>
          {open && (
            <View style={s.dropdown}>
              {options.map((opt) => (
                <Pressable
                  key={opt}
                  onPress={() => { onChange(opt); setOpen(false); }}
                  style={[s.dropdownItem, value === opt && s.dropdownItemActive]}
                >
                  <Text style={[s.optionText, value === opt && { color: colors.primary, fontWeight: '700' }]}>{opt}</Text>
                </Pressable>
              ))}
              {!options.length && <Text style={s.placeholderPad}>No options configured</Text>}
            </View>
          )}
        </View>
      );
      break;

    case 'radio':
      control = (
        <View style={s.choiceGroup}>
          {options.map((opt) => (
            <Pressable key={opt} accessibilityRole="radio" accessibilityState={{ checked: value === opt }} onPress={() => onChange(opt)} style={s.choice}>
              <Ionicons name={value === opt ? 'radio-button-on' : 'radio-button-off'} size={20} color={value === opt ? colors.primary : colors.muted} />
              <Text style={s.optionText}>{opt}</Text>
            </Pressable>
          ))}
        </View>
      );
      break;

    case 'checkbox':
      if (options.length) {
        const selected = Array.isArray(value) ? value : [];
        control = (
          <View style={s.choiceGroup}>
            {options.map((opt) => {
              const checked = selected.includes(opt);
              return (
                <Pressable
                  key={opt}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  onPress={() => onChange(checked ? selected.filter((o) => o !== opt) : [...selected, opt])}
                  style={s.choice}
                >
                  <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={checked ? colors.primary : colors.muted} />
                  <Text style={s.optionText}>{opt}</Text>
                </Pressable>
              );
            })}
          </View>
        );
      } else {
        // Single yes/no checkbox (e.g. consent). The label is shown next to the box.
        const checked = value === true;
        return (
          <View style={s.wrap}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={s.choice}>
              <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? colors.primary : colors.muted} />
              <Text style={[s.optionText, { flex: 1 }]}>
                {field.label}
                {field.required ? <Text style={s.req}> *</Text> : null}
              </Text>
            </Pressable>
            {error ? <Text style={s.error}>{error}</Text> : null}
          </View>
        );
      }
      break;

    default: {
      const multiline = field.type === 'textarea';
      control = (
        <TextInput
          value={String(value ?? '')}
          onChangeText={(t) => onChange(field.type === 'date' ? maskDate(t) : t)}
          placeholder={field.placeholder || (field.type === 'date' ? 'YYYY-MM-DD' : `Enter ${field.label.toLowerCase()}`)}
          placeholderTextColor="#9AA8B8"
          keyboardType={KEYBOARD[field.type] || 'default'}
          autoCapitalize={field.type === 'email' ? 'none' : 'sentences'}
          maxLength={field.type === 'date' ? 10 : undefined}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[s.input, multiline && s.textarea, error && s.inputError]}
        />
      );
    }
  }

  return (
    <View style={s.wrap}>
      {label}
      {control}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 },
  req: { color: colors.danger },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, color: colors.black, backgroundColor: '#fff' },
  textarea: { minHeight: 100, paddingTop: 12 },
  inputError: { borderColor: colors.danger },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { color: colors.black, flex: 1 },
  placeholder: { color: '#9AA8B8', flex: 1 },
  placeholderPad: { color: '#9AA8B8', padding: 12 },
  dropdown: { marginTop: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: '#fff', overflow: 'hidden' },
  dropdownItem: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  dropdownItemActive: { backgroundColor: '#EEF6FF' },
  choiceGroup: { gap: 4 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  optionText: { fontSize: 14, color: colors.black },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
});
