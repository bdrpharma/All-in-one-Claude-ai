import { supabase } from '../lib/supabase';

export const storageService = {
  async uploadFile(
    fileUri: string,
    folder: 'photos' | 'certificates',
    fileName: string
  ): Promise<string> {
    if (
      !fileUri ||
      fileUri === 'undefined' ||
      fileUri === 'null'
    ) {
      throw new Error('File URI is missing.');
    }

    const response = await fetch(fileUri);

    if (!response.ok) {
      throw new Error(
        `Unable to read selected file. Status: ${response.status}`
      );
    }

    const blob = await response.blob();

    if (blob.size === 0) {
      throw new Error('Selected file is empty.');
    }

    const sanitizedFileName = `${Date.now()}_${fileName.replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    )}`;

    const filePath = `${folder}/${sanitizedFileName}`;

    // Profile photos use doctor-profiles bucket.
    // Certificates and ID proofs use doctor-certificates bucket.
    const bucket =
      folder === 'photos'
        ? 'doctor-profiles'
        : 'doctor-certificates';

    console.log('Uploading to bucket:', bucket);
    console.log('File path:', filePath);
    console.log('File size:', blob.size);

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(filePath, blob, {
        contentType:
          blob.type || 'application/octet-stream',
        upsert: true,
      });

    if (error) {
      console.error('SUPABASE STORAGE ERROR:', error);
      throw error;
    }

    console.log('Upload successful:', data.path);

    // Get URL for the uploaded file.
    // This works as a directly accessible URL only
    // when the bucket is public.
    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  },
};

export const uploadDoctorProfilePhoto = async (
  mobile: string,
  fileUri: string
): Promise<string> => {
  return storageService.uploadFile(
    fileUri,
    'photos',
    `doctor_${mobile}_profile.jpg`
  );
};

export const uploadDoctorCertificate = async (
  mobile: string,
  documentType: string,
  fileUri: string
): Promise<string> => {
  return storageService.uploadFile(
    fileUri,
    'certificates',
    `doctor_${mobile}_${documentType}`
  );
};

// ---------------------------------------------------------------------------
// Doctor documents picked with expo-document-picker (images or PDF).
// Same buckets/folders as above; adds a real extension + content type and a size limit.

export const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

export type PickedDoc = { uri: string; name: string; mimeType?: string | null; size?: number | null };

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

/** Upload one doctor document and return its storage URL (what the admin panel opens). */
export async function uploadDoctorDocument(
  mobile: string,
  kind: 'profile' | 'qualification' | 'medical-council',
  doc: PickedDoc
): Promise<string> {
  const response = await fetch(doc.uri);
  if (!response.ok) throw new Error('Unable to read the selected file. Please choose it again.');
  const blob = await response.blob();
  if (blob.size === 0) throw new Error('The selected file is empty.');
  if (blob.size > MAX_DOC_BYTES) throw new Error(`${doc.name} is larger than 5 MB.`);

  const type = (doc.mimeType || blob.type || '').toLowerCase();
  const ext = EXT[type] || (doc.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const isPhoto = kind === 'profile';
  const bucket = isPhoto ? 'doctor-profiles' : 'doctor-certificates';
  const path = `${isPhoto ? 'photos' : 'certificates'}/${Date.now()}_doctor_${mobile.replace(/\D/g, '')}_${kind}.${ext}`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: type || 'application/octet-stream', upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  return supabase.storage.from(bucket).getPublicUrl(data.path).data.publicUrl;
}

/**
 * The doctor buckets are private, so a saved ".../object/public/<bucket>/<path>" URL does not load.
 * Turn it into a short-lived signed URL for display (null if it cannot be signed).
 */
export async function signedStorageUrl(savedUrl?: string | null, seconds = 3600): Promise<string | null> {
  const m = String(savedUrl || '').match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?]+)/);
  if (!m) return null;
  const { data, error } = await supabase.storage.from(m[1]).createSignedUrl(decodeURIComponent(m[2]), seconds);
  return error ? null : data?.signedUrl ?? null;
}
