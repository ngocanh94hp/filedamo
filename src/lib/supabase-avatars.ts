import { supabase } from './supabase';
import { requireAdmin } from './supabase-drivers';

export const DRIVER_AVATAR_BUCKET = 'driver-avatars';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
};

/** Returns a storage object path; never stores an expiring signed URL in drivers. */
export async function uploadDriverAvatar(file: File): Promise<string> {
  await requireAdmin();
  const ext = EXTENSIONS[file.type];
  if (!ext) throw new Error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP');
  if (file.size === 0 || file.size > MAX_AVATAR_BYTES) {
    throw new Error('Ảnh phải nhỏ hơn hoặc bằng 5 MB');
  }
  const path = `avatars/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(DRIVER_AVATAR_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export function driverAvatarPublicUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  // Legacy URLs from Hercules are not assumed to be valid Supabase object paths.
  if (!path.startsWith('avatars/') || path.includes('..')) return undefined;
  return supabase.storage.from(DRIVER_AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}
