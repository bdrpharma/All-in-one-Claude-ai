import React from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';

type Item = { icon: string; activeIcon: string; label: string; path: string; match: string[] };

export default function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { role, doctorId } = useAuthContext();
  const isDoctor = role === 'doctor';

  // Doctor app (reference screen 8): Home, Resources, Guidelines, Notifications, Profile.
  const doctorItems: Item[] = [
    { icon: 'home-outline', activeIcon: 'home', label: 'Home', path: '/(doctor)/home', match: ['/home'] },
    { icon: 'document-text-outline', activeIcon: 'document-text', label: 'Resources', path: '/(doctor)/resources', match: ['/resources'] },
    { icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark', label: 'Guidelines', path: '/(doctor)/guidelines', match: ['/guidelines'] },
    { icon: 'notifications-outline', activeIcon: 'notifications', label: 'Notifications', path: '/(doctor)/notifications', match: ['/notifications'] },
    { icon: 'person-circle-outline', activeIcon: 'person-circle', label: 'Profile', path: '/(doctor)/profile', match: ['/profile'] },
  ];

  const userItems: Item[] = [
    { icon: 'home-outline', activeIcon: 'home', label: 'Home', path: isDoctor ? '/(doctor)/home' : '/(user)/home', match: ['/home'] },
    { icon: 'medkit-outline', activeIcon: 'medkit', label: 'Medicines', path: '/(user)/medicines', match: ['/medicines', '/medicine-details'] },
    { icon: 'calendar-outline', activeIcon: 'calendar', label: 'Programs', path: '/(user)/programs', match: ['/programs', '/program-details', '/program-form'] },
    { icon: 'notifications-outline', activeIcon: 'notifications', label: 'Notifications', path: isDoctor ? '/(doctor)/notifications' : '/(user)/notifications', match: ['/notifications'] },
    { icon: 'person-outline', activeIcon: 'person', label: 'Profile', path: isDoctor ? '/(doctor)/profile' : '/(user)/profile', match: ['/profile'] },
  ];

  const items = isDoctor ? doctorItems : userItems;

  const handleNavigation = (path: string) => {
    if (isDoctor) {
      router.replace({ pathname: path as any, params: { doctorId: doctorId ?? '' } });
    } else {
      router.replace(path as any);
    }
  };

  return (
    <View style={styles.bar}>
      {items.map((item) => {
        const active = item.match.some((m) => pathname === m || pathname.endsWith(m));
        return (
          <Pressable
            key={item.label}
            onPress={() => handleNavigation(item.path)}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            testID={`nav-${item.label.toLowerCase()}`}
          >
            <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
              <Ionicons name={(active ? item.activeIcon : item.icon) as any} size={21} color={active ? colors.primary : colors.muted} />
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 66, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingBottom: 4,
  },
  item: { alignItems: 'center', minWidth: 58, flex: 1 },
  iconWrap: { width: 44, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: colors.primarySoft },
  label: { fontSize: 10, color: colors.muted, marginTop: 2, fontWeight: '600' },
  labelActive: { color: colors.primary, fontWeight: '800' },
});
