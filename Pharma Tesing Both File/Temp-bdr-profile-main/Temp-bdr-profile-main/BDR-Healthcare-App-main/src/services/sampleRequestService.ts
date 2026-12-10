// Request for Samples - FRONTEND ONLY. Requests live in AsyncStorage on this device.
// To add a backend later, re-implement fetchSampleRequests / createSampleRequest with the same
// signatures, delete exampleRequests() and set SAMPLES_LOCAL_ONLY to false. No screen needs to change.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NewSampleRequest, SampleRequest } from '@/src/types/sampleRequest';

/** While true, the screens say that requests are only saved on this device. */
export const SAMPLES_LOCAL_ONLY = true;

// One list per doctor, so two doctors on the same device never see each other's requests.
const storageKey = (doctorId: string) => `bdr_sample_requests_${doctorId}`;

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();

/** One example per status, so every tab and timeline can be seen before the backend exists. */
function exampleRequests(): SampleRequest[] {
  const base = { approvedAt: null, assignedAt: null, deliveredAt: null, rejectedAt: null, rejectionReason: null, isExample: true };
  return [
    { ...base, id: 'EXAMPLE-1', medicineName: 'Paracetamol 500mg', brandName: '', quantity: 10, remarks: '', status: 'pending', requestedAt: daysAgo(1) },
    { ...base, id: 'EXAMPLE-2', medicineName: 'Vitamin D3 600IU', brandName: '', quantity: 5, remarks: '', status: 'approved', requestedAt: daysAgo(4), approvedAt: daysAgo(3) },
    { ...base, id: 'EXAMPLE-3', medicineName: 'Amoxicillin 500mg', brandName: '', quantity: 20, remarks: '', status: 'rejected', requestedAt: daysAgo(7), rejectedAt: daysAgo(6), rejectionReason: 'Sample not available at the moment.' },
    { ...base, id: 'EXAMPLE-4', medicineName: 'Pantoprazole 40mg', brandName: '', quantity: 10, remarks: '', status: 'delivered', requestedAt: daysAgo(14), approvedAt: daysAgo(13), assignedAt: daysAgo(12), deliveredAt: daysAgo(10) },
  ];
}

/** The doctor's requests, newest first. */
export async function fetchSampleRequests(doctorId: string): Promise<SampleRequest[]> {
  const raw = await AsyncStorage.getItem(storageKey(doctorId));
  if (raw) {
    try {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved)) return saved;
    } catch {
      // unreadable data: start again from the examples
    }
  }
  const initial = exampleRequests();
  await AsyncStorage.setItem(storageKey(doctorId), JSON.stringify(initial));
  return initial;
}

export async function createSampleRequest(doctorId: string, input: NewSampleRequest): Promise<SampleRequest> {
  const request: SampleRequest = {
    id: `SR-${Date.now()}`,
    medicineName: input.medicineName.trim(),
    brandName: input.brandName.trim(),
    quantity: input.quantity,
    remarks: input.remarks.trim(),
    status: 'pending',
    requestedAt: new Date().toISOString(),
    approvedAt: null,
    assignedAt: null,
    deliveredAt: null,
    rejectedAt: null,
    rejectionReason: null,
  };
  const existing = await fetchSampleRequests(doctorId);
  await AsyncStorage.setItem(storageKey(doctorId), JSON.stringify([request, ...existing]));
  return request;
}
