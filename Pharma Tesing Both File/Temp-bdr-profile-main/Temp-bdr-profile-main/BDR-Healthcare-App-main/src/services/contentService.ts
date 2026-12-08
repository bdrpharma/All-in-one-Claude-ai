// Read-only content for the user app, mapped once from the live Supabase columns.
// (Replaces the old hard-coded sample medicines/programs/notifications.)
import { supabase } from '@/src/lib/supabase';

const lc = (v: unknown) => String(v ?? '').trim().toLowerCase();

// ---------------- Medicines ----------------
export type MedicineItem = {
  id: number; name: string; company: string; composition: string; description: string; image: string | null;
  category: string; dosageForm: string; strength: string; prescriptionRequired: boolean;
};

const mapMedicine = (m: any): MedicineItem => ({
  id: Number(m.id),
  name: m.medicine_name || m.name || 'Medicine',
  company: m.company_name || '',
  composition: m.composition || '',
  description: m.description || '',
  image: m.image_url || null,
  category: m.category || '',
  dosageForm: m.dosage_form || '',
  strength: m.strength || '',
  prescriptionRequired: Boolean(m.prescription_required),
});

/** Medicines that are not switched off by the admin (status active or not set). */
export async function fetchMedicines(): Promise<MedicineItem[]> {
  const { data, error } = await supabase.from('medicines').select('*').order('medicine_name', { ascending: true });
  if (error) throw error;
  return (data || []).filter((m) => !m.status || lc(m.status) === 'active').map(mapMedicine);
}

export async function fetchMedicine(id: number): Promise<MedicineItem | null> {
  const { data, error } = await supabase.from('medicines').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? mapMedicine(data) : null;
}

// ---------------- Programs ----------------
export type ProgramItem = {
  id: number; title: string; description: string; image: string | null; type: string;
  startDate: string | null; endDate: string | null; registrationOpen: boolean; zone: string; status: string;
  audience: string;
};

// Visible statuses: current 'active' plus the approved canonical values (D3).
const VISIBLE_PROGRAM = new Set(['active', 'published', 'ongoing']);

async function zoneNames(ids: number[]): Promise<Record<number, string>> {
  const unique = [...new Set(ids.filter((v) => Number.isFinite(v) && v > 0))]; // skip programs without a zone
  if (!unique.length) return {};
  const { data } = await supabase.from('zones').select('id, zone_name').in('id', unique);
  return Object.fromEntries((data || []).map((z: any) => [Number(z.id), z.zone_name]));
}

const mapProgram = (p: any, zones: Record<number, string>): ProgramItem => ({
  id: Number(p.id),
  title: p.title || 'Program',
  description: p.short_description || p.description || '',
  image: p.banner_image_url || null,
  type: p.program_type || '',
  startDate: p.start_date || null,
  endDate: p.end_date || null,
  registrationOpen: p.registration_open !== false && VISIBLE_PROGRAM.has(lc(p.status)),
  zone: p.zone_id ? zones[Number(p.zone_id)] || '' : '',
  status: lc(p.status),
  audience: lc(p.target_audience),
});

export async function fetchPrograms(): Promise<ProgramItem[]> {
  const { data, error } = await supabase.from('programs').select('*').order('start_date', { ascending: false, nullsFirst: false });
  if (error) throw error;
  const rows = (data || []).filter((p) => VISIBLE_PROGRAM.has(lc(p.status)));
  const zones = await zoneNames(rows.map((p) => Number(p.zone_id)));
  return rows.map((p) => mapProgram(p, zones));
}

// Programs the admin published for doctors (target audience doctors / both / all).
const FOR_DOCTOR_PROGRAMS = new Set(['', 'doctors', 'doctor', 'hcp', 'both', 'all']);

/** CMS Program list on the doctor app: visible programs whose audience includes doctors. */
export async function fetchDoctorPrograms(): Promise<ProgramItem[]> {
  return (await fetchPrograms()).filter((p) => FOR_DOCTOR_PROGRAMS.has(p.audience));
}

export async function fetchProgram(id: number): Promise<ProgramItem | null> {
  const { data, error } = await supabase.from('programs').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const zones = await zoneNames([Number(data.zone_id)]);
  return mapProgram(data, zones);
}

// ---------------- Blogs ----------------
export type BlogItem = { id: number; title: string; summary: string; content: string; image: string | null; category: string; date: string | null; author: string };

const mapBlog = (b: any): BlogItem => {
  const content = b.content && lc(b.content) !== 'loading' ? b.content : '';
  return {
    id: Number(b.id),
    title: b.title || 'Health Article',
    summary: b.short_description || '',
    content: content || b.short_description || '',
    image: b.featured_image_url || null,
    // blogs.category is planned (D8); until then the admin stores the category in target_audience.
    category: b.category || (['users', 'doctors', 'both', 'all'].includes(lc(b.target_audience)) ? '' : b.target_audience || ''),
    date: b.published_at || b.created_at || null,
    author: b.published_by || '',
  };
};

export async function fetchBlogs(): Promise<BlogItem[]> {
  const { data, error } = await supabase.from('blogs').select('*').order('published_at', { ascending: false, nullsFirst: false });
  if (error) throw error;
  return (data || []).filter((b) => !b.status || lc(b.status) === 'published').map(mapBlog);
}

export async function fetchBlog(id: number): Promise<BlogItem | null> {
  const { data, error } = await supabase.from('blogs').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? mapBlog(data) : null;
}

// ---------------- Medical stores ----------------
export type StoreItem = { id: number; name: string; address: string; pinCode: string; mobile: string; latitude: number | null; longitude: number | null };

/** Active stores for one PIN code (case-insensitive status, as before). */
export async function fetchStoresByPin(pin: string): Promise<StoreItem[]> {
  const { data, error } = await supabase.from('medical_stores').select('*').eq('pin_code', pin.trim()).ilike('status', 'active');
  if (error) throw error;
  return (data || []).map((s: any) => ({
    id: Number(s.id),
    name: s.store_name || 'Medical Store',
    address: s.address || '',
    pinCode: s.pin_code || '',
    mobile: s.mobile || '',
    latitude: s.latitude ?? null,
    longitude: s.longitude ?? null,
  }));
}

/** Directions link: exact coordinates when the store has them, otherwise its address + PIN. */
export function directionsUrl(store: StoreItem) {
  const q = store.latitude != null && store.longitude != null
    ? `${store.latitude},${store.longitude}`
    : `${store.name}, ${store.address}, ${store.pinCode}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

// ---------------- Notifications ----------------
export type NotificationItem = { id: number; title: string; message: string; createdAt: string | null; type: string };

const HIDDEN_NOTIFICATION = new Set(['draft', 'inactive', 'archived', 'deleted']);
const FOR_USERS = new Set(['', 'users', 'user', 'both', 'all']);

export async function fetchUserNotifications(): Promise<NotificationItem[]> {
  const { data, error } = await supabase.from('notifications').select('*').order('id', { ascending: false });
  if (error) throw error;
  return (data || [])
    .filter((n: any) => FOR_USERS.has(lc(n.target_audience)) && !HIDDEN_NOTIFICATION.has(lc(n.status)))
    .map((n: any) => ({
      id: Number(n.id),
      title: n.title || 'Notification',
      message: n.message || n.body || '',
      createdAt: n.created_at || null,
      type: lc(n.notification_type || n.type || n.category),
    }));
}
