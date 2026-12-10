import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import Header from '@/src/components/Header';
import Loading from '@/src/components/Loading';
import CustomButton from '@/src/components/CustomButton';
import { EmptyState } from '@/src/components/ui';
import { SampleRequestCard, SAMPLE_STATUS, STATUS_ORDER } from '@/src/components/samples/SampleBits';
import { useSampleRequests } from '@/src/hooks/useSampleRequests';
import { colors } from '@/src/constants/colors';
import type { SampleStatus } from '@/src/types/sampleRequest';

// My Sample Requests, filtered by status.
export default function MySampleRequests() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<SampleStatus>(STATUS_ORDER.find((k) => k === params.tab) ?? 'pending');
  const { requests, loading, error, reload } = useSampleRequests();

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="My Sample Requests" />
      {/* Equal-width tabs, so all four stay visible on small phones */}
      <View style={s.tabs}>
        {STATUS_ORDER.map((key) => (
          <Pressable key={key} onPress={() => setTab(key)} style={[s.tab, key === tab && s.tabActive]} accessibilityRole="tab" accessibilityState={{ selected: key === tab }} testID={`sample-tab-${key}`}>
            <Text style={[s.tabText, key === tab && s.tabTextActive]} numberOfLines={1}>{SAMPLE_STATUS[key].tab}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={requests.filter((r) => r.status === tab)}
        keyExtractor={(r) => r.id}
        contentContainerStyle={s.list}
        renderItem={({ item }) => (
          <SampleRequestCard request={item} onPress={() => router.push({ pathname: '/(doctor)/sample-request-details', params: { id: item.id } })} />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="flask-outline"
            title={error || `No ${SAMPLE_STATUS[tab].tab.toLowerCase()} requests`}
            message={error ? undefined : 'Sample requests with this status will appear here.'}
            action={
              error
                ? <CustomButton title="Try Again" onPress={reload} />
                : <CustomButton title="Request Medicine Sample" onPress={() => router.push('/(doctor)/sample-request-form')} />
            }
          />
        }
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 14 },
  tab: { flex: 1, height: 36, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  tabTextActive: { color: '#fff' },
  list: { padding: 16, paddingBottom: 32, gap: 12 },
});
