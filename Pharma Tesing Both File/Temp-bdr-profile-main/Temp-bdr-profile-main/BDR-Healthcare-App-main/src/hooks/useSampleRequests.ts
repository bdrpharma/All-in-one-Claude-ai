import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuthContext } from '@/src/context/AuthContext';
import { fetchSampleRequests } from '@/src/services/sampleRequestService';
import type { SampleRequest } from '@/src/types/sampleRequest';

/** The logged-in doctor's sample requests, reloaded whenever the screen comes into focus. */
export function useSampleRequests() {
  const router = useRouter();
  const { doctorId, profileLoaded } = useAuthContext();
  const [requests, setRequests] = useState<SampleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!profileLoaded) return; // wait until the saved login is restored
    if (!doctorId) {
      router.replace('/(auth)/login');
      return;
    }
    try {
      setRequests(await fetchSampleRequests(doctorId));
      setError('');
    } catch {
      setError('Could not load your sample requests.');
    } finally {
      setLoading(false);
    }
  }, [doctorId, profileLoaded]);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  return { requests, loading, error, reload };
}
