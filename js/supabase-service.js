/**
 * Supabase Service Layer for Mithu's Cake Shop
 * --------------------------------------------------------------------------
 * Handles public read queries, real-time subscriptions, secure admin auth,
 * `admin_users` allowlist verification, product CRUD, settings updates, and
 * image uploads to Supabase Storage.
 */
import { SUPABASE_CONFIG, isSupabaseConfigured } from './config.js';
import { DEFAULT_PRODUCTS, DEFAULT_SITE_SETTINGS } from './defaults.js';
import { sanitizeFilename, validateImageFile } from './utils.js';

let clientPromise = null;

export { isSupabaseConfigured };

export async function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!clientPromise) {
    clientPromise = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm').then(
      ({ createClient }) =>
        createClient(SUPABASE_CONFIG.url.trim(), SUPABASE_CONFIG.anonKey.trim(), {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        })
    );
  }
  return clientPromise;
}

function mergeSettings(row) {
  if (!row) return { ...DEFAULT_SITE_SETTINGS };
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...row,
    hero_banner_urls:
      Array.isArray(row.hero_banner_urls) && row.hero_banner_urls.length > 0
        ? row.hero_banner_urls
        : DEFAULT_SITE_SETTINGS.hero_banner_urls,
    about_highlights:
      Array.isArray(row.about_highlights) && row.about_highlights.length > 0
        ? row.about_highlights
        : DEFAULT_SITE_SETTINGS.about_highlights,
  };
}

/**
 * Fetch public site settings (falls back gracefully if Supabase isn't connected yet).
 */
export async function fetchSiteSettings() {
  const client = await getSupabaseClient();
  if (!client) {
    return { data: { ...DEFAULT_SITE_SETTINGS }, source: 'defaults' };
  }
  const { data, error } = await client
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) throw error;
  return { data: mergeSettings(data), source: 'supabase' };
}

/**
 * Fetch products list.
 * Public storefront receives only available items (RLS enforces this too).
 */
export async function fetchProducts({ includeUnavailable = false } = {}) {
  const client = await getSupabaseClient();
  if (!client) {
    return { data: DEFAULT_PRODUCTS.map((p) => ({ ...p })), source: 'defaults' };
  }
  let query = client
    .from('products')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (!includeUnavailable) {
    query = query.eq('is_available', true);
  }

  const { data, error } = await query;
  if (error) throw error;
  return { data: data || [], source: 'supabase' };
}

/**
 * Subscribe to real-time updates on products & site_settings
 * so admin edits automatically appear on the public storefront.
 */
export async function subscribeToStorefrontChanges(onChange) {
  const client = await getSupabaseClient();
  if (!client) return () => {};

  const channel = client
    .channel('mithu-storefront-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products' },
      () => onChange('products')
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'site_settings' },
      () => onChange('settings')
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}

/* =========================================================================
   AUTHENTICATION & ADMIN AUTHORIZATION
   ========================================================================= */

export async function signInAdmin(email, password) {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured yet. Update js/config.js first.');
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;

  const isAdmin = await checkIsAdmin(data.user);
  if (!isAdmin) {
    await client.auth.signOut();
    throw new Error(
      'This account is not authorized as an admin. Add your user ID to the admin_users table in Supabase.'
    );
  }

  return data.session;
}

export async function signOutAdmin() {
  const client = await getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function getActiveAdminSession() {
  const client = await getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client.auth.getSession();
  if (error || !data.session) return null;

  const isAdmin = await checkIsAdmin(data.session.user);
  if (!isAdmin) {
    return null;
  }
  return data.session;
}

export async function checkIsAdmin(user) {
  if (!user) return false;
  const client = await getSupabaseClient();
  if (!client) return false;

  const { data, error } = await client
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.warn('Admin verification check failed:', error.message);
    return false;
  }
  return Boolean(data?.user_id);
}

/* =========================================================================
   ADMIN CRUD — PRODUCTS
   ========================================================================= */

export async function createProduct(payload) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const { data, error } = await client
    .from('products')
    .insert([payload])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProduct(id, payload) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const { data, error } = await client
    .from('products')
    .update(payload)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const { error } = await client.from('products').delete().eq('id', id);
  if (error) throw error;
}

/* =========================================================================
   ADMIN CRUD — SITE SETTINGS
   ========================================================================= */

export async function saveSiteSettings(payload) {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const { data, error } = await client
    .from('site_settings')
    .upsert({ id: 1, ...payload }, { onConflict: 'id' })
    .select()
    .single();
  if (error) throw error;
  return mergeSettings(data);
}

/* =========================================================================
   ADMIN — IMAGE UPLOAD & STORAGE
   ========================================================================= */

export async function uploadImage(file, folder = 'products') {
  const validation = validateImageFile(file);
  if (!validation.valid) throw new Error(validation.error);

  const client = await getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, '') || 'products';
  const filePath = `${safeFolder}/${sanitizeFilename(file.name)}`;

  const { error: uploadError } = await client.storage
    .from(SUPABASE_CONFIG.storageBucket)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) throw uploadError;

  const { data } = client.storage
    .from(SUPABASE_CONFIG.storageBucket)
    .getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error('Image uploaded, but failed to obtain public URL.');
  }
  return data.publicUrl;
}

/**
 * Best-effort removal of a previously uploaded image from our own bucket.
 */
export async function removeImageByUrl(publicUrl) {
  if (!publicUrl) return;
  const client = await getSupabaseClient();
  if (!client) return;

  const marker = `/storage/v1/object/public/${SUPABASE_CONFIG.storageBucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;

  const filePath = decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
  if (!filePath) return;

  try {
    await client.storage.from(SUPABASE_CONFIG.storageBucket).remove([filePath]);
  } catch (err) {
    console.warn('Could not delete old image from storage:', err);
  }
}
