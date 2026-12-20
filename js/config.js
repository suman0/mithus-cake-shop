/**
 * Public Supabase Configuration for Mithu's Cake Shop
 * --------------------------------------------------------------------------
 * SAFE FOR FRONTEND:
 *   • Only put your Supabase Project URL and public "anon" (publishable) key.
 *   • NEVER put your `service_role` secret key or any admin password here!
 *   • All write operations are strictly protected by Supabase Row Level Security
 *     (RLS) and the `public.admin_users` allowlist defined in supabase/schema.sql.
 *
 * Leave these blank while previewing locally; the public storefront will
 * display the curated default catalog until connected.
 */
export const SUPABASE_CONFIG = {
  url: window.__SUPABASE_CONFIG__?.url || '',
  anonKey: window.__SUPABASE_CONFIG__?.anonKey || '',
  storageBucket: 'cake-media',
};

export function isSupabaseConfigured() {
  const url = (SUPABASE_CONFIG.url || '').trim();
  const key = (SUPABASE_CONFIG.anonKey || '').trim();
  return (
    url.length > 0 &&
    key.length > 0 &&
    /^https?:\/\//i.test(url) &&
    !url.includes('YOUR_PROJECT_ID') &&
    !key.includes('YOUR_ANON_KEY')
  );
}
