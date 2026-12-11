import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createDemoClient } from './demo-supabase.ts';

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Thiếu cấu hình Supabase => chạy CHẾ ĐỘ DEMO (dữ liệu lưu trong trình duyệt, xem demo-supabase.ts)
 * thay vì báo lỗi trang trắng. Có đủ cấu hình => dùng Supabase thật như cũ.
 */
export const isDemoMode = !url || !publishableKey;

/** Browser client: use only publishable key; RLS and server-side admin checks are mandatory. */
export const supabase: SupabaseClient = isDemoMode
  ? (createDemoClient() as unknown as SupabaseClient)
  : createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
