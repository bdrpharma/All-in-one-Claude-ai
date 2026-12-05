// Shared UI building blocks for the BDR Healthcare user app (reference: "User App – Complete Screen Flow").
import React from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Image, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadow } from '@/src/constants/colors';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Rounded search field. Pass onPress (without onChangeText) to use it as a button that opens a search screen. */
export function SearchBar({ value, onChangeText, placeholder, onPress, testID }: {
  value?: string; onChangeText?: (t: string) => void; placeholder: string; onPress?: () => void; testID?: string;
}) {
  if (onPress && !onChangeText) {
    return (
      <Pressable style={s.search} onPress={onPress} testID={testID} accessibilityRole="search">
        <Ionicons name="search" size={18} color={colors.muted} />
        <Text style={s.searchPlaceholder}>{placeholder}</Text>
      </Pressable>
    );
  }
  return (
    <View style={s.search}>
      <Ionicons name="search" size={18} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA8B8"
        style={s.searchInput}
        testID={testID}
        returnKeyType="search"
      />
      {value ? (
        <Pressable onPress={() => onChangeText?.('')} hitSlop={8} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color="#9AA8B8" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Horizontal filter chips. */
export function Chips({ items, value, onChange }: { items: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={{ flexGrow: 0 }}>
      {items.map((it) => {
        const active = it.key === value;
        return (
          <Pressable key={it.key} onPress={() => onChange(it.key)} style={[s.chip, active && s.chipActive]} accessibilityState={{ selected: active }}>
            <Text style={[s.chipText, active && s.chipTextActive]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Card({ children, style, onPress, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]} testID={testID}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]} testID={testID}>{children}</View>;
}

/** Soft coloured circle/rounded tile with an icon. */
export function IconTile({ name, color = colors.primary, bg = colors.primarySoft, size = 46, iconSize = 22, round = false }: {
  name: IconName; color?: string; bg?: string; size?: number; iconSize?: number; round?: boolean;
}) {
  return (
    <View style={{ width: size, height: size, borderRadius: round ? size / 2 : 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={iconSize} color={color} />
    </View>
  );
}

/** Image with an icon fallback (never a fake stock photo). */
export function Thumb({ uri, icon = 'image-outline', size = 64, radius = 12, style }: { uri?: string | null; icon?: IconName; size?: number | '100%'; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [failed, setFailed] = React.useState(false);
  const dims = size === '100%' ? { width: '100%' as const, height: '100%' as const } : { width: size, height: size };
  if (uri && !failed) {
    return <Image source={{ uri }} style={[dims, { borderRadius: radius, backgroundColor: '#EEF3F8' }, style as any]} resizeMode="cover" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[dims, { borderRadius: radius, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Ionicons name={icon} size={typeof size === 'number' ? Math.max(20, size * 0.4) : 40} color={colors.primary} />
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({ icon = 'file-tray-outline', title, message, action }: { icon?: IconName; title: string; message?: string; action?: React.ReactNode }) {
  return (
    <View style={s.empty}>
      <IconTile name={icon} size={64} iconSize={30} round />
      <Text style={s.emptyTitle}>{title}</Text>
      {message ? <Text style={s.emptyText}>{message}</Text> : null}
      {action ? <View style={{ marginTop: 14, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

/** Menu row: icon, title, optional subtitle, chevron. */
export function ListRow({ icon, title, subtitle, onPress, color = colors.primary, bg = colors.primarySoft, danger, right, testID }: {
  icon: IconName; title: string; subtitle?: string; onPress?: () => void; color?: string; bg?: string; danger?: boolean; right?: React.ReactNode; testID?: string;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: '#F7FAFD' }]} testID={testID} accessibilityRole="button">
      <IconTile name={icon} color={danger ? colors.danger : color} bg={danger ? colors.dangerSoft : bg} size={40} iconSize={20} round />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[s.rowTitle, danger && { color: colors.danger }]}>{title}</Text>
        {subtitle ? <Text style={s.rowSub} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {right ?? (danger ? null : <Ionicons name="chevron-forward" size={18} color="#A7B4C2" />)}
    </Pressable>
  );
}

export function Badge({ text, color = colors.primary, bg = colors.primarySoft }: { text: string; color?: string; bg?: string }) {
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

/** Small pill button used on cards ("Join Now", "Fill Now"). */
export function PillButton({ title, onPress, testID }: { title: string; onPress?: () => void; testID?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.pill, pressed && { opacity: 0.8 }]} testID={testID}>
      <Text style={s.pillText}>{title}</Text>
    </Pressable>
  );
}

export function MetaLine({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={s.meta}>
      <Ionicons name={icon} size={13} color={colors.muted} />
      <Text style={s.metaText} numberOfLines={1}>{text}</Text>
    </View>
  );
}

// ---------- formatting helpers ----------
export function formatDate(value?: string | null) {
  if (!value) return '';
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
export function dateRange(start?: string | null, end?: string | null) {
  const a = formatDate(start), b = formatDate(end);
  if (a && b && a !== b) return `${a} – ${b}`;
  return a || b;
}
export function timeAgo(value?: string | null) {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff)) return '';
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return formatDate(value);
}
/** Estimated reading time from real text (≈200 words/minute). */
export function readTime(text?: string | null) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 200))} min read`;
}
export const titleCase = (v?: string | null) => String(v || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  searchInput: { flex: 1, fontSize: 14, color: colors.black, height: '100%' as any, outlineStyle: 'none' as any },
  searchPlaceholder: { flex: 1, fontSize: 14, color: '#9AA8B8' },
  chips: { gap: 8, paddingVertical: 4, paddingRight: 8 },
  chip: { paddingHorizontal: 16, height: 34, borderRadius: 17, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#EEF2F7', ...shadow },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  sectionAction: { fontSize: 13, fontWeight: '700', color: colors.primary },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 14, textAlign: 'center' },
  emptyText: { fontSize: 13, color: colors.muted, marginTop: 6, textAlign: 'center', lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  pill: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, alignSelf: 'flex-start' },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metaText: { fontSize: 12, color: colors.muted, flexShrink: 1 },
});
