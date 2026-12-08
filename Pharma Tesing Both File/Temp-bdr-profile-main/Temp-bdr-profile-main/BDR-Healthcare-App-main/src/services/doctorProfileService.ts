// Doctor Profile data: the logged-in doctor's own `doctors` row, zone, documents and registrations.
import { supabase } from '@/src/lib/supabase';
import { getZoneByPincode } from './userService';

export type DoctorRow = {
  id: number;
  name: string | null;
  email: string | null;
  mobile: string | null;
  registration_number: string | null;
  specialization: string | null;
  hospital_name: string | null;
  address: string | null;
  pin_code: string | null;
  zone_id: number | null;
  status: string | null;
  remarks: string | null;
  approval_date: string | null;
  created_at: string | null;
  profile_photo_url: string | null;
  qualification_certificate_url: string | null;
  medical_council_certificate_url: string | null;
  qualification?: string | null; // only if the column is ever added
};

export async function getDoctorProfile(id: number): Promise<DoctorRow | null> {
  const { data, error } = await supabase.from('doctors').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as DoctorRow) || null;
}

export async function getZoneName(zoneId?: number | null): Promise<string> {
  if (!zoneId) return '';
  const { data } = await supabase.from('zones').select('zone_name').eq('id', zoneId).maybeSingle();
  return data?.zone_name || '';
}

export type DoctorProfileUpdate = {
  name: string;
  email: string;
  specialization: string;
  hospital_name: string;
  address: string;
  pin_code: string;
};

/**
 * Save the editable fields on the logged-in doctor's row only (matched by id AND mobile).
 * The registration number, documents and status are verified by the admin and are not editable here.
 * A changed PIN code re-assigns the zone from pin_codes (kept as is when the PIN is not mapped).
 */
export async function updateDoctorProfile(id: number, mobile: string, input: DoctorProfileUpdate, currentPin?: string | null, currentZone?: number | null): Promise<DoctorRow> {
  const pin = input.pin_code.trim();
  const zone_id = pin && pin !== (currentPin || '') ? (await getZoneByPincode(pin)) ?? currentZone ?? null : currentZone ?? null;
  const { data, error } = await supabase
    .from('doctors')
    .update({
      name: input.name.trim(),
      email: input.email.trim() || null,
      specialization: input.specialization.trim(),
      hospital_name: input.hospital_name.trim(),
      address: input.address.trim(),
      pin_code: pin,
      zone_id,
    })
    .eq('id', id)
    .eq('mobile', mobile)
    .select('*');
  if (error) throw error;
  if (!data || data.length !== 1) throw new Error('Profile not found. Please log in again.');
  return data[0] as DoctorRow;
}

export type DoctorRegistration = { id: number; title: string; status: string; remarks: string | null; createdAt: string | null; programId: number | null };

/** The doctor's own form / program registrations (form_submissions.doctor_id). */
export async function fetchDoctorRegistrations(doctorId: number): Promise<DoctorRegistration[]> {
  const { data, error } = await supabase
    .from('form_submissions')
    .select('id, form_id, program_id, program_title, status, remarks, created_at')
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = data || [];
  const formIds = [...new Set(rows.map((r: any) => r.form_id).filter((v: any) => v != null))];
  const titles: Record<number, string> = {};
  if (formIds.length) {
    const { data: forms } = await supabase.from('forms').select('id, title').in('id', formIds);
    (forms || []).forEach((f: any) => { titles[Number(f.id)] = f.title; });
  }
  return rows.map((r: any) => ({
    id: Number(r.id),
    title: r.program_title || titles[Number(r.form_id)] || 'Application',
    status: String(r.status || 'submitted'),
    remarks: r.remarks ?? null,
    createdAt: r.created_at ?? null,
    programId: r.program_id == null ? null : Number(r.program_id),
  }));
}
