-- ============================================================================
-- MITHU'S CAKE SHOP — SUPABASE DATABASE, STORAGE & SECURITY SCHEMA
-- ============================================================================
-- Run this entire script in your Supabase Dashboard → SQL Editor → New Query.
--
-- Security model:
--   • Public visitors (anon) can ONLY READ products, site_settings, and images.
--   • Only authenticated users listed in `public.admin_users` can INSERT,
--     UPDATE, or DELETE products, site_settings, or storage objects.
--   • Regular authenticated accounts CANNOT modify anything.
--   • Never put your `service_role` key in frontend code!
-- ============================================================================

-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Admin allowlist table
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- Helper function: checks whether the current signed-in user is an allowlisted admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

-- Only admins can view their own membership row (prevents listing all admins publicly)
drop policy if exists "Admins can read own membership" on public.admin_users;
create policy "Admins can read own membership"
  on public.admin_users
  for select
  to authenticated
  using (user_id = auth.uid());

-- Explicitly block all direct client writes to admin_users (manage via SQL Editor)
drop policy if exists "No client insert on admin_users" on public.admin_users;
create policy "No client insert on admin_users"
  on public.admin_users for insert to authenticated, anon with check (false);

drop policy if exists "No client update on admin_users" on public.admin_users;
create policy "No client update on admin_users"
  on public.admin_users for update to authenticated, anon using (false);

drop policy if exists "No client delete on admin_users" on public.admin_users;
create policy "No client delete on admin_users"
  on public.admin_users for delete to authenticated, anon using (false);

-- 3. Automatic updated_at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 4. Site Settings table (singleton row id = 1)
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  shop_name text not null default 'Mithu''s Cake Shop',
  tagline text not null default 'Made with Love, Baked with Happiness.',
  logo_url text not null default 'assets/images/logo-mithu.svg',
  hero_eyebrow text not null default 'Handcrafted Fresh Daily',
  hero_subtitle text not null default 'Artisan 100% vegetarian cakes crafted with premium ingredients, delicate buttercream artistry, and timeless homemade warmth.',
  hero_banner_urls jsonb not null default '[
    {"url": "assets/images/hero-banner-1.jpg", "alt": "Luxury pink rose and cream celebration cake", "headline": "Celebrations Taste Sweeter Together"},
    {"url": "assets/images/hero-banner-2.jpg", "alt": "Assorted pastel eggless cupcakes and pastries", "headline": "Freshly Baked Happiness, Every Day"}
  ]'::jsonb,
  whatsapp_number text not null default '919876543210',
  whatsapp_greeting text not null default 'Hello Mithu''s Cake Shop! I would like to place an order.',
  veg_badge_title text not null default '100% VEG – PURE VEGETARIAN CAKES',
  veg_badge_subtitle text not null default 'Every single sponge, frosting, mousse, and decoration in our kitchen is crafted completely egg-free and 100% vegetarian — so everyone at your table can celebrate freely.',
  about_title text not null default 'Baked From the Heart, Crafted for Your Moments',
  about_text text not null default 'Welcome to Mithu''s Cake Shop — a boutique home bakery born out of a deep passion for delicate flavors and heartfelt celebrations. Every cake is baked fresh to order using real dairy butter, Belgian cocoa, seasonal fruits, and zero eggs or artificial shortcuts. From intimate birthdays to grand milestones, we pour love into every swirl.',
  about_image_url text not null default 'assets/images/hero-banner-2.jpg',
  about_highlights jsonb not null default '[
    {"title": "100% Egg-Free", "detail": "Dedicated pure vegetarian kitchen"},
    {"title": "Baked Fresh", "detail": "Made to order, never frozen"},
    {"title": "Premium Ingredients", "detail": "Real cream, fresh fruits & rich cocoa"},
    {"title": "Custom Designs", "detail": "Personalized for every occasion"}
  ]'::jsonb,
  contact_phone text not null default '+91 98765 43210',
  contact_email text not null default 'hello@mithuscakeshop.com',
  contact_address text not null default '12 Rose Garden Lane, Near City Park, India',
  contact_hours text not null default 'Daily: 9:00 AM – 9:00 PM',
  instagram_url text not null default 'https://instagram.com/',
  facebook_url text not null default 'https://facebook.com/',
  youtube_url text not null default 'https://youtube.com/',
  currency_symbol text not null default '₹',
  footer_note text not null default 'Baked fresh with love for every sweet celebration.',
  updated_at timestamptz not null default now()
);

drop trigger if exists set_site_settings_updated_at on public.site_settings;
create trigger set_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.handle_updated_at();

alter table public.site_settings enable row level security;

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Only admins can insert site settings" on public.site_settings;
create policy "Only admins can insert site settings"
  on public.site_settings
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Only admins can update site settings" on public.site_settings;
create policy "Only admins can update site settings"
  on public.site_settings
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Only admins can delete site settings" on public.site_settings;
create policy "Only admins can delete site settings"
  on public.site_settings
  for delete
  to authenticated
  using (public.is_admin());

-- 5. Products table
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  price numeric(10, 2) not null check (price >= 0),
  price_label text not null default '500g',
  category text not null default 'Signature Cakes',
  description text not null default '',
  image_url text not null default '',
  is_featured boolean not null default false,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_sort on public.products (sort_order asc, created_at desc);
create index if not exists idx_products_category on public.products (category);

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at
  before update on public.products
  for each row execute function public.handle_updated_at();

alter table public.products enable row level security;

drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products"
  on public.products
  for select
  to anon, authenticated
  using (is_available = true or public.is_admin());

drop policy if exists "Only admins can insert products" on public.products;
create policy "Only admins can insert products"
  on public.products
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Only admins can update products" on public.products;
create policy "Only admins can update products"
  on public.products
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Only admins can delete products" on public.products;
create policy "Only admins can delete products"
  on public.products
  for delete
  to authenticated
  using (public.is_admin());

-- 6. Storage bucket for cake photos, hero banners, logo & about image
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cake-media',
  'cake-media',
  true,
  5242880, -- 5 MB limit
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "Public can view cake media" on storage.objects;
create policy "Public can view cake media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'cake-media');

drop policy if exists "Only admins can upload cake media" on storage.objects;
create policy "Only admins can upload cake media"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'cake-media' and public.is_admin());

drop policy if exists "Only admins can update cake media" on storage.objects;
create policy "Only admins can update cake media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'cake-media' and public.is_admin())
  with check (bucket_id = 'cake-media' and public.is_admin());

drop policy if exists "Only admins can delete cake media" on storage.objects;
create policy "Only admins can delete cake media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'cake-media' and public.is_admin());

-- 7. Seed default site settings (only if empty)
insert into public.site_settings (id)
values (1)
on conflict (id) do nothing;

-- 8. Seed initial cake menu (only if products table is empty)
do $$
begin
  if not exists (select 1 from public.products) then
    insert into public.products (name, price, price_label, category, description, image_url, is_featured, is_available, sort_order)
    values
      (
        'Strawberry Rose Cream Cake',
        850,
        '500g',
        'Signature Cakes',
        'Soft vanilla sponge crowned with velvety blush buttercream swirls, fresh strawberries, white chocolate, and gold pearls.',
        'assets/images/cake-rose-strawberry.jpg',
        true,
        true,
        1
      ),
      (
        'Belgian Chocolate Truffle Cake',
        950,
        '500g',
        'Chocolate Lovers',
        'Rich eggless dark cocoa sponge drenched in glossy Belgian chocolate ganache, cocoa truffles, curls, and raspberries.',
        'assets/images/cake-chocolate-truffle.jpg',
        true,
        true,
        2
      ),
      (
        'Heart Red Velvet Cake',
        900,
        '500g',
        'Signature Cakes',
        'Charming heart-shaped crimson velvet sponge topped with silky cream cheese rosette, red crumbs, and berry glaze.',
        'assets/images/cake-red-velvet.jpg',
        true,
        true,
        3
      ),
      (
        'Royal Pistachio Rose Cake',
        1150,
        '500g',
        'Specialty Cakes',
        'Creamy eggless pistachio cream cake on a nutty biscuit base, adorned with roasted pistachio glaze and dried rose petals.',
        'assets/images/cake-pistachio-rose.jpg',
        true,
        true,
        4
      ),
      (
        'Fresh Blueberry Cream Tart',
        1250,
        '500g',
        'Specialty Cakes',
        'Delicate buttery crust filled with whipped vanilla cream custard and generously crowned with plump wild blueberries.',
        'assets/images/cake-blueberry-cheesecake.jpg',
        true,
        true,
        5
      ),
      (
        'Vanilla Choco-Drip Cake',
        780,
        '500g',
        'Classic Favorites',
        'Fluffy classic vanilla sponge wrapped in ivory buttercream, finished with dramatic dark chocolate drip and shavings.',
        'assets/images/cake-vanilla-cream.jpg',
        false,
        true,
        6
      ),
      (
        'Chocolate Rose Birthday Cake',
        1050,
        '1 kg',
        'Custom Cakes',
        'Velvety milk chocolate sponge topped with hand-piped cocoa buttercream roses, ganache drip, and custom celebration message.',
        'assets/images/cake-chocolate-rose-bday.jpg',
        false,
        true,
        7
      ),
      (
        'Pastel Floral Celebration Cake',
        1450,
        '1 kg',
        'Custom Cakes',
        'Elegant blush-pink and ivory layered celebration cake styled with fresh pastel roses — customizable in any flavor.',
        'assets/images/cake-custom-floral.jpg',
        true,
        true,
        8
      );
  end if;
end $$;

-- 9. Enable Realtime updates so public storefront refreshes automatically (optional)
do $$
begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.site_settings;
exception when duplicate_object then null;
end $$;

-- ============================================================================
-- FINAL STEP — ADD YOUR ADMIN USER (run AFTER creating a user in Auth):
-- ============================================================================
-- 1. Go to Supabase Dashboard → Authentication → Users → Add User (Email + Password)
-- 2. Disable public Sign Ups under Authentication → Sign In / Providers → Email
--    (or "Allow new users to sign up" = OFF) for extra security.
-- 3. Copy the newly created user's UUID and run:
--
--    insert into public.admin_users (user_id, email, display_name)
--    values ('YOUR-USER-UUID-HERE', 'your-admin-email@example.com', 'Mithu');
-- ============================================================================
