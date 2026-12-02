import { supabase } from '../lib/supabase';

export interface CreateUserInput {
  name: string;
  mobile: string;
  email: string;
  address: string;
  pin_code: string;
  profile_photo_url?: string;
}

// 1. PIN code to zone_id auto lookup
export const getZoneByPincode = async (pincode: string): Promise<number | null> => {
  try {
    const { data, error } = await supabase
      .from('pin_codes')
      .select('zone_id')
      .eq('pin_code', pincode.trim())
      .maybeSingle();

    if (error) {
      console.warn('Zone auto-assignment failed:', error.message);
      return null;
    }

    return data?.zone_id ? Number(data.zone_id) : null;
  } catch {
    return null;
  }
};

/** Last 10 digits of an Indian mobile number ("+91 98765-43210" → "9876543210"). */
export const normalizeMobile = (mobile: string | null | undefined): string =>
  String(mobile ?? '').replace(/\D/g, '').slice(-10);

/** Exact stored forms a 10-digit number may have. Never a partial/LIKE match. */
const mobileVariants = (mobile: string): string[] => {
  const m = normalizeMobile(mobile);
  return m ? [m, `+91${m}`, `91${m}`, `+91 ${m}`] : [];
};

// Columns the app needs for the signed-in user's own profile.
const PROFILE_COLUMNS =
  'id, name, mobile, email, address, pin_code, zone_id, status, profile_photo_url, created_at';

// 2. Fetch User by mobile (exact match on the normalised number)
export const getUserByMobile = async (mobile: string) => {
  const variants = mobileVariants(mobile);
  if (!variants.length) return null;

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .in('mobile', variants)
    .order('id', { ascending: true })
    .limit(1);

  if (error) throw error;
  return data?.[0] ?? null;
};

/**
 * Loads the signed-in user's own row. Both the id AND the mobile saved at login
 * must match, so a stale or tampered id can never load another person's profile.
 */
export const getUserProfileById = async (id: number, mobile: string | null) => {
  const { data, error } = await supabase
    .from('users')
    .select(PROFILE_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  if (normalizeMobile((data as any).mobile) !== normalizeMobile(mobile)) return null;
  return data as any;
};

/** Updates ONLY the signed-in user's row (filtered by id and mobile). */
export const updateUserProfile = async (
  id: number,
  mobile: string | null,
  changes: { name: string; email: string; address: string }
) => {
  const variants = mobileVariants(mobile ?? '');
  if (!id || !variants.length) throw new Error('You are not signed in. Please log in again.');

  const { data, error } = await supabase
    .from('users')
    .update({
      name: changes.name.trim(),
      email: changes.email.trim(),
      address: changes.address.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .in('mobile', variants)
    .select(PROFILE_COLUMNS);

  if (error) throw error;
  if (!data || data.length !== 1) throw new Error('Profile not found. Please log in again.');
  return data[0] as any;
};

// 3. Create or update user matching users table columns
export const createUser = async (input: CreateUserInput) => {
  const zoneId = await getZoneByPincode(input.pin_code);

  const existing = await getUserByMobile(input.mobile);

  if (existing) {
    const { data, error } = await supabase
      .from('users')
      .update({
        name: input.name.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        pin_code: input.pin_code.trim(),
        zone_id: zoneId || existing.zone_id,
        profile_photo_url: input.profile_photo_url || existing.profile_photo_url,
        last_login: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('users')
    .insert([
      {
        name: input.name.trim(),
        mobile: input.mobile.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        pin_code: input.pin_code.trim(),
        zone_id: zoneId,
        status: 'active',
        profile_photo_url: input.profile_photo_url || null,
        last_login: new Date().toISOString(),
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
};