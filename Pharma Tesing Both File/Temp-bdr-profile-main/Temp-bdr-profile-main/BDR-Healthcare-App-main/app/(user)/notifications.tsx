import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, View, Text, StyleSheet, RefreshControl } from 'react-native';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import { Card, EmptyState, IconTile, timeAgo } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchUserNotifications, type NotificationItem } from '../../src/services/contentService';

// Icon and colour picked from the notification's own type/title words.
function look(n: NotificationItem): { icon: any; color: string; bg: string } {
  const t = `${n.type} ${n.title}`.toLowerCase();
  if (/program|camp|event|webinar/.test(t)) return { icon: 'calendar', color: colors.orange, bg: colors.orangeSoft };
  if (/blog|article|read/.test(t)) return { icon: 'book', color: colors.pink, bg: colors.pinkSoft };
  if (/registr|approv|application|form|status/.test(t)) return { icon: 'checkmark-circle', color: colors.green, bg: colors.greenLight };
  if (/tip|health|wellness/.test(t)) return { icon: 'heart', color: colors.danger, bg: colors.dangerSoft };
  return { icon: 'notifications', color: colors.primary, bg: colors.primarySoft };
}

export default function Notifications() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setItems(await fetchUserNotifications());
    } catch (err) {
      console.error('Error fetching notifications:', err);
      setError('Could not load notifications. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Notifications" />
      <FlatList
        data={items}
        keyExtractor={(n) => String(n.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="notifications-off-outline" title={error || 'No notifications yet'} message={error ? undefined : "We'll let you know about new programs, articles and updates here."} />}
        renderItem={({ item }) => {
          const l = look(item);
          return (
            <Card style={styles.card} testID="notification">
              <IconTile name={l.icon} color={l.color} bg={l.bg} size={44} iconSize={20} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.title}>{item.title}</Text>
                {item.message ? <Text style={styles.text}>{item.message}</Text> : null}
                {item.createdAt ? <Text style={styles.time}>{timeAgo(item.createdAt)}</Text> : null}
              </View>
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 90, gap: 10 },
  card: { flexDirection: 'row', alignItems: 'flex-start', padding: 12 },
  title: { fontWeight: '800', color: colors.text, fontSize: 14 },
  text: { color: colors.muted, fontSize: 13, marginTop: 3, lineHeight: 19 },
  time: { color: '#9AA8B8', fontSize: 11, marginTop: 6 },
});
