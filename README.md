# Mithu's Cake Shop — 100% Pure Vegetarian Bakery Website

A modern, mobile-first, SEO-friendly website for **Mithu's Cake Shop** (*"Made with Love, Baked with Happiness."*) built with a romantic pink, cream, and white patisserie theme, instant **WhatsApp ordering** (no cart, checkout, or payment gateway), and a **secure Supabase-powered Admin Dashboard**.

## Key Features

### Public Storefront (`index.html`)
- Romantic pink, cream, and white bakery design with smooth scroll animations.
- Editable hero banner carousel with studio cake photography.
- Editable shop logo, shop name, and tagline.
- Prominent **"100% VEG – PURE VEGETARIAN CAKES"** highlight banner with authentic green Veg symbol.
- Dynamic category filters and responsive cake cards.
- Every cake includes a **WhatsApp Order** button that opens WhatsApp with a pre-filled message containing the product name, weight, and price.
- Clickable cake detail modal lightbox.
- About Us section with 4 editable bakery highlights.
- Contact section, floating WhatsApp button, and footer with social links.
- Real-time sync: changes published in the Admin Dashboard automatically appear on the public site.

### Secure Admin Dashboard (`admin.html`)
- Protected by real **Supabase Email + Password Authentication** AND a database **`public.admin_users` allowlist**.
- Regular signed-up users cannot edit anything; zero passwords or secret keys exist in frontend code.
- **Cakes & Products**: Add, edit, hide/show, mark as Bestseller, reorder, and delete cakes with image upload.
- **Hero Banners**: Upload, reorder, edit alt text, add URLs, and remove banner images.
- **Logo & Branding**: Upload/change shop logo, edit shop name, tagline, currency symbol, hero text, and 100% Veg badge content.
- **About Us**: Edit heading, bakery story, About photo, and 4 highlight cards.
- **WhatsApp & Contact**: Update WhatsApp number, default greeting, phone, email, address, opening hours, social links, and footer note.

---

## Project Structure

```text
├── index.html               # Public SEO-friendly storefront
├── admin.html               # Secure Admin Login & Dashboard
├── css/
│   ├── styles.css           # Storefront pink/cream/white styles
│   └── admin.css            # Admin dashboard styles
├── js/
│   ├── config.js            # Public Supabase URL & anon key (NO secrets!)
│   ├── defaults.js          # Curated default cakes & shop content
│   ├── supabase-service.js  # Auth, Postgres CRUD, Storage & Realtime
│   ├── utils.js             # Escaping, WhatsApp URL builder, validation, toasts
│   ├── app.js               # Storefront rendering controller
│   └── admin.js             # Admin dashboard controller
├── supabase/
│   └── schema.sql           # Database tables, RLS policies, storage bucket & seed data
├── assets/images/           # Hero banners, logo & cake photography
├── favicon.svg
├── robots.txt
├── sitemap.xml
└── .env.example
```

---

## Setup Guide (Connect Supabase in 4 Easy Steps)

1. **Create a Supabase Project**
   - Go to [supabase.com](https://supabase.com) and create a new free project.

2. **Run the Database & Security Schema**
   - Open **SQL Editor → New Query** in Supabase.
   - Copy and paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - This creates:
     - `public.admin_users` (authorized admin allowlist)
     - `public.site_settings` (singleton row for shop branding, banners, veg badge, contact & social links)
     - `public.products` (cake catalog seeded with 8 signature 100% veg cakes)
     - `cake-media` public Storage bucket (5 MB image limit, admin-only uploads/deletes)
     - Strict **Row Level Security (RLS)** policies on every table and storage object.

3. **Create Your Admin User & Authorize Them**
   - Go to **Authentication → Users → Add User** and create your admin account with an email & strong password.
   - Go to **Authentication → Sign In / Providers → Email** and turn **Allow new users to sign up** to **OFF** (recommended).
   - Copy the newly created user's **UUID**, then run this in the SQL Editor:
     ```sql
     insert into public.admin_users (user_id, email, display_name)
     values ('YOUR-USER-UUID-HERE', 'your-admin-email@example.com', 'Mithu');
     ```

4. **Connect the Frontend (`js/config.js`)**
   - In Supabase, go to **Project Settings → API** and copy:
     - **Project URL**
     - **anon / publishable key** (*NEVER* copy the `service_role` key!)
   - Paste both values into `js/config.js`:
     ```js
     export const SUPABASE_CONFIG = {
       url: 'https://YOUR_PROJECT_ID.supabase.co',
       anonKey: 'YOUR_PUBLIC_ANON_KEY',
       storageBucket: 'cake-media',
     };
     ```

---

## Running Locally

Since this project uses clean ES Modules with zero build step required, run any local HTTP server in the project folder:

```bash
python -m http.server 8080
```

Then open:
- Public Storefront: `http://localhost:8080/`
- Admin Dashboard: `http://localhost:8080/admin.html`

> **Note:** Before connecting Supabase, the public storefront gracefully displays the curated default menu and studio photography, while `admin.html` keeps the dashboard locked until real Supabase authentication is configured.

---

## Deploying to Production

This website deploys directly with **zero build command** on:
- **Netlify** (drag & drop the folder, or connect Git)
- **Vercel** (static site, output directory `.`)
- **Cloudflare Pages**
- **GitHub Pages**

Before launching publicly:
- Update the domain URL in `robots.txt` and `sitemap.xml`.
- Log into `admin.html` and set your real WhatsApp number (digits with country code, e.g. `919876543210`).
- Double-check that your `service_role` key is never placed in any frontend file.

---

## Security Summary
- **Public (`anon`) access**: Read-only access to `site_settings`, available `products`, and `cake-media` images.
- **Admin access**: Enforced server-side via Postgres RLS checking `public.is_admin()` against `public.admin_users`.
- **XSS prevention**: All dynamic content rendered on both storefront and admin is HTML-escaped and URL-sanitized.
- **Upload safety**: Storage bucket enforces allowed image MIME types (`jpeg`, `png`, `webp`, `gif`) and a 5 MB max file size.
