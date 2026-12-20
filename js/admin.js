/**
 * Secure Admin Dashboard Controller — Mithu's Cake Shop
 * Only authenticated users listed in `public.admin_users` can access or modify data.
 */
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  fetchSiteSettings,
  getActiveAdminSession,
  isSupabaseConfigured,
  removeImageByUrl,
  saveSiteSettings,
  signInAdmin,
  signOutAdmin,
  updateProduct,
  uploadImage,
} from './supabase-service.js';
import {
  escapeHtml,
  formatErrorMessage,
  formatPrice,
  normalizeHeroBanners,
  normalizeWhatsAppNumber,
  sanitizeUrl,
  showToast,
} from './utils.js';

const TAB_TITLES = {
  products: 'Cakes & Products',
  banners: 'Hero Banners',
  branding: 'Logo & Branding',
  about: 'About Us',
  contact: 'WhatsApp & Contact',
};

const state = {
  settings: null,
  products: [],
  banners: [],
  editingProductId: null,
  pendingDeleteId: null,
  pendingProductFile: null,
  pendingLogoFile: null,
  pendingAboutFile: null,
  session: null,
};

/* =========================================================================
   AUTH VIEW / DASHBOARD SWITCHING
   ========================================================================= */

function showAuthScreen(message = '') {
  document.getElementById('auth-screen').hidden = false;
  document.getElementById('admin-shell').hidden = true;

  const setupNotice = document.getElementById('setup-notice');
  const submitBtn = document.getElementById('login-submit');
  const emailInput = document.getElementById('login-email');
  const passInput = document.getElementById('login-password');

  const configured = isSupabaseConfigured();
  setupNotice.hidden = configured;
  submitBtn.disabled = !configured;
  emailInput.disabled = !configured;
  passInput.disabled = !configured;

  const errEl = document.getElementById('login-error');
  if (message) {
    errEl.textContent = message;
    errEl.hidden = false;
  } else {
    errEl.hidden = true;
  }
}

function showDashboard(session) {
  state.session = session;
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('admin-shell').hidden = false;
  document.getElementById('admin-email-display').textContent = session.user?.email || 'Admin';
}

/* =========================================================================
   DATA LOADING & STATS
   ========================================================================= */

async function refreshAll() {
  const [settingsRes, productsRes] = await Promise.all([
    fetchSiteSettings(),
    fetchProducts({ includeUnavailable: true }),
  ]);

  state.settings = settingsRes.data;
  state.products = productsRes.data;
  state.banners = normalizeHeroBanners(state.settings.hero_banner_urls);

  populateSettingsForms();
  renderBanners();
  renderProducts();
  updateStats();
}

function updateStats() {
  document.getElementById('stat-total').textContent = String(state.products.length);
  document.getElementById('stat-available').textContent = String(
    state.products.filter((p) => p.is_available).length
  );
  document.getElementById('stat-featured').textContent = String(
    state.products.filter((p) => p.is_featured).length
  );
  document.getElementById('stat-banners').textContent = String(state.banners.length);
}

/* =========================================================================
   PRODUCTS CRUD
   ========================================================================= */

function renderProducts() {
  const grid = document.getElementById('admin-products-grid');
  const emptyEl = document.getElementById('admin-products-empty');
  const query = (document.getElementById('product-search')?.value || '').trim().toLowerCase();
  const currency = state.settings?.currency_symbol || '₹';

  const filtered = state.products.filter((p) => {
    if (!query) return true;
    return (
      (p.name || '').toLowerCase().includes(query) ||
      (p.category || '').toLowerCase().includes(query) ||
      (p.description || '').toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;
  grid.innerHTML = filtered
    .map((p) => {
      const img = sanitizeUrl(p.image_url, 'assets/images/cake-rose-strawberry.jpg');
      return `
        <article class="admin-product-card ${p.is_available ? '' : 'is-hidden'}">
          <div class="admin-product-card__media">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" loading="lazy" />
            <div class="badge-row">
              <span class="chip">${p.is_available ? 'Live' : 'Hidden'}</span>
              ${p.is_featured ? '<span class="chip chip--pink">Bestseller</span>' : ''}
            </div>
          </div>
          <div class="admin-product-card__body">
            <span class="admin-product-card__cat">${escapeHtml(p.category || 'Signature Cakes')}</span>
            <h4>${escapeHtml(p.name)}</h4>
            <div class="admin-product-card__price">
              ${escapeHtml(formatPrice(p.price, currency))}
              ${p.price_label ? `<span>/ ${escapeHtml(p.price_label)}</span>` : ''}
            </div>
            <p class="admin-product-card__desc">${escapeHtml(p.description || '')}</p>
            <div class="admin-product-card__actions">
              <button type="button" class="btn btn--outline btn--sm" data-edit-id="${escapeHtml(p.id)}">Edit</button>
              <button type="button" class="btn btn--danger-outline btn--sm" data-delete-id="${escapeHtml(p.id)}">Delete</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const product = state.products.find((item) => String(item.id) === btn.dataset.editId);
      if (product) openProductModal(product);
    });
  });

  grid.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const product = state.products.find((item) => String(item.id) === btn.dataset.deleteId);
      if (product) openDeleteModal(product);
    });
  });
}

function openProductModal(product = null) {
  state.editingProductId = product ? product.id : null;
  state.pendingProductFile = null;

  document.getElementById('product-modal-heading').textContent = product
    ? 'Edit Cake'
    : 'Add New Cake';
  document.getElementById('prod-id').value = product ? product.id : '';
  document.getElementById('prod-name').value = product?.name || '';
  document.getElementById('prod-price').value = product?.price ?? '';
  document.getElementById('prod-price-label').value = product?.price_label || '500g';
  document.getElementById('prod-category').value = product?.category || 'Signature Cakes';
  document.getElementById('prod-sort-order').value = product?.sort_order ?? state.products.length + 1;
  document.getElementById('prod-description').value = product?.description || '';
  document.getElementById('prod-featured').checked = Boolean(product?.is_featured);
  document.getElementById('prod-available').checked = product ? Boolean(product.is_available) : true;
  document.getElementById('prod-file-input').value = '';

  const imgUrl = sanitizeUrl(product?.image_url, 'assets/images/cake-rose-strawberry.jpg');
  document.getElementById('prod-image-url').value = product?.image_url || '';
  document.getElementById('prod-img-preview').src = imgUrl;

  document.getElementById('product-form-modal').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeProductModal() {
  document.getElementById('product-form-modal').hidden = true;
  document.body.style.overflow = '';
  state.pendingProductFile = null;
  state.editingProductId = null;
}

async function handleProductSubmit(e) {
  e.preventDefault();
  const saveBtn = document.getElementById('prod-save-btn');
  const origText = saveBtn.textContent;

  const name = document.getElementById('prod-name').value.trim();
  const price = Number(document.getElementById('prod-price').value);
  if (!name) {
    showToast('Please enter a cake name.', 'error');
    return;
  }
  if (!Number.isFinite(price) || price < 0) {
    showToast('Please enter a valid price.', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  try {
    const existing = state.editingProductId
      ? state.products.find((p) => String(p.id) === String(state.editingProductId))
      : null;

    let imageUrl = document.getElementById('prod-image-url').value.trim();

    if (state.pendingProductFile) {
      imageUrl = await uploadImage(state.pendingProductFile, 'products');
      if (existing?.image_url && existing.image_url !== imageUrl) {
        removeImageByUrl(existing.image_url);
      }
    }

    const payload = {
      name,
      price,
      price_label: document.getElementById('prod-price-label').value.trim() || '500g',
      category: document.getElementById('prod-category').value.trim() || 'Signature Cakes',
      description: document.getElementById('prod-description').value.trim(),
      image_url: imageUrl,
      sort_order: Number(document.getElementById('prod-sort-order').value) || 0,
      is_featured: document.getElementById('prod-featured').checked,
      is_available: document.getElementById('prod-available').checked,
    };

    if (state.editingProductId) {
      await updateProduct(state.editingProductId, payload);
      showToast(`"${name}" updated successfully.`);
    } else {
      await createProduct(payload);
      showToast(`"${name}" added to your cake menu!`);
    }

    closeProductModal();
    await refreshAll();
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4800);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = origText;
  }
}

function openDeleteModal(product) {
  state.pendingDeleteId = product.id;
  document.getElementById('delete-modal-text').textContent =
    `Are you sure you want to delete "${product.name}"? It will be permanently removed from your menu.`;
  document.getElementById('delete-modal').hidden = false;
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  document.getElementById('delete-modal').hidden = true;
}

async function handleConfirmDelete() {
  if (!state.pendingDeleteId) return;
  const btn = document.getElementById('confirm-delete-btn');
  btn.disabled = true;
  btn.textContent = 'Deleting...';

  try {
    const product = state.products.find((p) => String(p.id) === String(state.pendingDeleteId));
    await deleteProduct(state.pendingDeleteId);
    if (product?.image_url) {
      removeImageByUrl(product.image_url);
    }
    showToast('Cake deleted successfully.');
    closeDeleteModal();
    await refreshAll();
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4500);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Yes, Delete';
  }
}

/* =========================================================================
   HERO BANNERS MANAGER
   ========================================================================= */

function renderBanners() {
  const listEl = document.getElementById('banner-list');
  if (!listEl) return;

  if (state.banners.length === 0) {
    listEl.innerHTML = '<div class="empty-card"><p>No banners yet. Upload an image above to get started.</p></div>';
    return;
  }

  listEl.innerHTML = state.banners
    .map(
      (b, idx) => `
        <div class="banner-item" data-banner-idx="${idx}">
          <img src="${escapeHtml(sanitizeUrl(b.url))}" alt="${escapeHtml(b.alt || 'Hero banner')}" class="banner-item__thumb" />
          <div class="banner-item__fields">
            <input type="text" data-banner-alt="${idx}" value="${escapeHtml(b.alt || '')}" placeholder="Image description (alt text for SEO)" />
            <input type="text" data-banner-url="${idx}" value="${escapeHtml(b.url)}" placeholder="Image URL" />
          </div>
          <div class="banner-item__actions">
            <button type="button" class="btn btn--outline btn--sm" data-banner-move="-1" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move up">&uarr;</button>
            <button type="button" class="btn btn--outline btn--sm" data-banner-move="1" data-idx="${idx}" ${idx === state.banners.length - 1 ? 'disabled' : ''} title="Move down">&darr;</button>
            <button type="button" class="btn btn--danger-outline btn--sm" data-banner-remove="${idx}">Remove</button>
          </div>
        </div>
      `
    )
    .join('');

  listEl.querySelectorAll('[data-banner-alt]').forEach((input) => {
    input.addEventListener('input', () => {
      state.banners[Number(input.dataset.bannerAlt)].alt = input.value;
    });
  });

  listEl.querySelectorAll('[data-banner-url]').forEach((input) => {
    input.addEventListener('input', () => {
      state.banners[Number(input.dataset.bannerUrl)].url = input.value.trim();
    });
  });

  listEl.querySelectorAll('[data-banner-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const dir = Number(btn.dataset.bannerMove);
      const target = idx + dir;
      if (target < 0 || target >= state.banners.length) return;
      [state.banners[idx], state.banners[target]] = [state.banners[target], state.banners[idx]];
      renderBanners();
    });
  });

  listEl.querySelectorAll('[data-banner-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.bannerRemove);
      const [removed] = state.banners.splice(idx, 1);
      if (removed?.url) removeImageByUrl(removed.url);
      renderBanners();
      updateStats();
    });
  });
}

async function handleBannerUpload(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;

  try {
    showToast('Uploading banner image...', 'info', 2200);
    const url = await uploadImage(file, 'banners');
    state.banners.push({ url, alt: "Mithu's Cake Shop featured banner", headline: '' });
    renderBanners();
    updateStats();
    showToast('Banner uploaded! Click "Save Banners" to publish.');
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4800);
  }
}

async function handleSaveBanners() {
  const btn = document.getElementById('save-banners-btn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    const cleaned = state.banners.filter((b) => b.url && b.url.trim());
    state.settings = await saveSiteSettings({
      ...state.settings,
      hero_banner_urls: cleaned,
    });
    state.banners = normalizeHeroBanners(state.settings.hero_banner_urls);
    renderBanners();
    updateStats();
    showToast('Homepage banners saved and live!');
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4800);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Banners';
  }
}

/* =========================================================================
   SITE SETTINGS FORMS (Branding, About, Contact)
   ========================================================================= */

function populateSettingsForms() {
  const s = state.settings;
  if (!s) return;

  // Sidebar mirror
  document.getElementById('sidebar-shop-name').textContent = s.shop_name || "Mithu's Cake Shop";
  document.getElementById('sidebar-logo').src = sanitizeUrl(s.logo_url, 'assets/images/logo-mithu.svg');

  // Branding
  document.getElementById('branding-logo-preview').src = sanitizeUrl(s.logo_url, 'assets/images/logo-mithu.svg');
  document.getElementById('set-logo-url').value = s.logo_url || '';
  document.getElementById('set-shop-name').value = s.shop_name || '';
  document.getElementById('set-currency').value = s.currency_symbol || '₹';
  document.getElementById('set-tagline').value = s.tagline || '';
  document.getElementById('set-hero-eyebrow').value = s.hero_eyebrow || '';
  document.getElementById('set-hero-subtitle').value = s.hero_subtitle || '';
  document.getElementById('set-veg-title').value = s.veg_badge_title || '';
  document.getElementById('set-veg-subtitle').value = s.veg_badge_subtitle || '';

  // About
  document.getElementById('about-img-preview').src = sanitizeUrl(s.about_image_url, 'assets/images/hero-banner-2.jpg');
  document.getElementById('set-about-image-url').value = s.about_image_url || '';
  document.getElementById('set-about-title').value = s.about_title || '';
  document.getElementById('set-about-text').value = s.about_text || '';

  const highlights = Array.isArray(s.about_highlights) ? s.about_highlights.slice(0, 4) : [];
  while (highlights.length < 4) highlights.push({ title: '', detail: '' });

  document.getElementById('highlights-editor').innerHTML = highlights
    .map(
      (h, i) => `
        <div class="highlight-pair">
          <input type="text" data-hl-title="${i}" value="${escapeHtml(h.title || '')}" placeholder="Highlight ${i + 1} title" />
          <input type="text" data-hl-detail="${i}" value="${escapeHtml(h.detail || '')}" placeholder="Short description" />
        </div>
      `
    )
    .join('');

  // Contact
  document.getElementById('set-whatsapp-number').value = s.whatsapp_number || '';
  document.getElementById('set-whatsapp-greeting').value = s.whatsapp_greeting || '';
  document.getElementById('set-contact-phone').value = s.contact_phone || '';
  document.getElementById('set-contact-email').value = s.contact_email || '';
  document.getElementById('set-contact-hours').value = s.contact_hours || '';
  document.getElementById('set-contact-address').value = s.contact_address || '';
  document.getElementById('set-instagram').value = s.instagram_url || '';
  document.getElementById('set-facebook').value = s.facebook_url || '';
  document.getElementById('set-youtube').value = s.youtube_url || '';
  document.getElementById('set-footer-note').value = s.footer_note || '';
}

async function handleSaveBranding(e) {
  e.preventDefault();
  const btn = document.getElementById('save-branding-btn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    let logoUrl = document.getElementById('set-logo-url').value.trim();
    if (state.pendingLogoFile) {
      const oldLogo = state.settings?.logo_url;
      logoUrl = await uploadImage(state.pendingLogoFile, 'branding');
      state.pendingLogoFile = null;
      if (oldLogo && oldLogo !== logoUrl) removeImageByUrl(oldLogo);
    }

    state.settings = await saveSiteSettings({
      ...state.settings,
      logo_url: logoUrl || 'assets/images/logo-mithu.svg',
      shop_name: document.getElementById('set-shop-name').value.trim(),
      currency_symbol: document.getElementById('set-currency').value.trim() || '₹',
      tagline: document.getElementById('set-tagline').value.trim(),
      hero_eyebrow: document.getElementById('set-hero-eyebrow').value.trim(),
      hero_subtitle: document.getElementById('set-hero-subtitle').value.trim(),
      veg_badge_title: document.getElementById('set-veg-title').value.trim(),
      veg_badge_subtitle: document.getElementById('set-veg-subtitle').value.trim(),
    });

    populateSettingsForms();
    showToast('Branding & logo saved! Live site updated.');
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4800);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Branding Changes';
  }
}

async function handleSaveAbout(e) {
  e.preventDefault();
  const btn = document.getElementById('save-about-btn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    let aboutImgUrl = document.getElementById('set-about-image-url').value.trim();
    if (state.pendingAboutFile) {
      const oldImg = state.settings?.about_image_url;
      aboutImgUrl = await uploadImage(state.pendingAboutFile, 'about');
      state.pendingAboutFile = null;
      if (oldImg && oldImg !== aboutImgUrl) removeImageByUrl(oldImg);
    }

    const highlights = [0, 1, 2, 3]
      .map((i) => ({
        title: document.querySelector(`[data-hl-title="${i}"]`)?.value.trim() || '',
        detail: document.querySelector(`[data-hl-detail="${i}"]`)?.value.trim() || '',
      }))
      .filter((h) => h.title);

    state.settings = await saveSiteSettings({
      ...state.settings,
      about_image_url: aboutImgUrl || 'assets/images/hero-banner-2.jpg',
      about_title: document.getElementById('set-about-title').value.trim(),
      about_text: document.getElementById('set-about-text').value.trim(),
      about_highlights: highlights,
    });

    populateSettingsForms();
    showToast('About Us section saved!');
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4800);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save About Section';
  }
}

async function handleSaveContact(e) {
  e.preventDefault();
  const btn = document.getElementById('save-contact-btn');
  const waDigits = normalizeWhatsAppNumber(document.getElementById('set-whatsapp-number').value);
  if (waDigits.length < 8) {
    showToast('Please enter a valid WhatsApp number with country code.', 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    state.settings = await saveSiteSettings({
      ...state.settings,
      whatsapp_number: waDigits,
      whatsapp_greeting: document.getElementById('set-whatsapp-greeting').value.trim(),
      contact_phone: document.getElementById('set-contact-phone').value.trim(),
      contact_email: document.getElementById('set-contact-email').value.trim(),
      contact_hours: document.getElementById('set-contact-hours').value.trim(),
      contact_address: document.getElementById('set-contact-address').value.trim(),
      instagram_url: document.getElementById('set-instagram').value.trim(),
      facebook_url: document.getElementById('set-facebook').value.trim(),
      youtube_url: document.getElementById('set-youtube').value.trim(),
      footer_note: document.getElementById('set-footer-note').value.trim(),
    });

    populateSettingsForms();
    showToast('WhatsApp & contact details saved!');
  } catch (err) {
    showToast(formatErrorMessage(err), 'error', 4800);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Contact Details';
  }
}

/* =========================================================================
   EVENT WIRING
   ========================================================================= */

function wireEvents() {
  // Login form
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    const submitBtn = document.getElementById('login-submit');

    errEl.hidden = true;
    if (!email || !password) {
      errEl.textContent = 'Please enter both email and password.';
      errEl.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const session = await signInAdmin(email, password);
      showDashboard(session);
      await refreshAll();
      showToast('Welcome back to your bakery dashboard!');
    } catch (err) {
      errEl.textContent = formatErrorMessage(err);
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In Securely';
    }
  });

  // Sign out
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await signOutAdmin();
    showAuthScreen();
    showToast('Signed out securely.', 'info');
  });

  // Sidebar navigation
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const closeSidebar = () => {
    sidebar.classList.remove('is-open');
    overlay.hidden = true;
  };

  document.getElementById('mobile-sidebar-btn').addEventListener('click', () => {
    sidebar.classList.add('is-open');
    overlay.hidden = false;
  });
  overlay.addEventListener('click', closeSidebar);

  document.querySelectorAll('.side-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.side-link').forEach((el) => el.classList.toggle('is-active', el === btn));
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('is-active', panel.dataset.panel === tab);
      });
      document.getElementById('panel-title').textContent = TAB_TITLES[tab] || 'Dashboard';
      closeSidebar();
    });
  });

  // Products
  document.getElementById('product-search').addEventListener('input', renderProducts);
  document.getElementById('add-product-btn').addEventListener('click', () => openProductModal(null));
  document.getElementById('product-form').addEventListener('submit', handleProductSubmit);
  document.querySelectorAll('[data-close-admin-modal]').forEach((el) => {
    el.addEventListener('click', closeProductModal);
  });

  document.getElementById('prod-file-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingProductFile = file;
    document.getElementById('prod-img-preview').src = URL.createObjectURL(file);
  });
  document.getElementById('prod-image-url').addEventListener('input', (e) => {
    const val = e.target.value.trim();
    if (val && !state.pendingProductFile) {
      document.getElementById('prod-img-preview').src = sanitizeUrl(val, 'assets/images/cake-rose-strawberry.jpg');
    }
  });

  // Delete modal
  document.querySelectorAll('[data-close-delete-modal]').forEach((el) => {
    el.addEventListener('click', closeDeleteModal);
  });
  document.getElementById('confirm-delete-btn').addEventListener('click', handleConfirmDelete);

  // Banners
  document.getElementById('banner-upload-input').addEventListener('change', handleBannerUpload);
  document.getElementById('banner-url-add-btn').addEventListener('click', () => {
    const input = document.getElementById('banner-url-input');
    const url = sanitizeUrl(input.value);
    if (!url) {
      showToast('Please enter a valid image URL.', 'error');
      return;
    }
    state.banners.push({ url, alt: "Mithu's Cake Shop banner", headline: '' });
    input.value = '';
    renderBanners();
    updateStats();
  });
  document.getElementById('save-banners-btn').addEventListener('click', handleSaveBanners);

  // Branding logo upload preview
  document.getElementById('logo-upload-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingLogoFile = file;
    document.getElementById('branding-logo-preview').src = URL.createObjectURL(file);
  });
  document.getElementById('set-logo-url').addEventListener('input', (e) => {
    if (!state.pendingLogoFile && e.target.value.trim()) {
      document.getElementById('branding-logo-preview').src = sanitizeUrl(e.target.value, 'assets/images/logo-mithu.svg');
    }
  });
  document.getElementById('branding-form').addEventListener('submit', handleSaveBranding);

  // About photo upload preview
  document.getElementById('about-upload-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingAboutFile = file;
    document.getElementById('about-img-preview').src = URL.createObjectURL(file);
  });
  document.getElementById('set-about-image-url').addEventListener('input', (e) => {
    if (!state.pendingAboutFile && e.target.value.trim()) {
      document.getElementById('about-img-preview').src = sanitizeUrl(e.target.value, 'assets/images/hero-banner-2.jpg');
    }
  });
  document.getElementById('about-form').addEventListener('submit', handleSaveAbout);

  // Contact
  document.getElementById('contact-form').addEventListener('submit', handleSaveContact);

  // Escape closes modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProductModal();
      closeDeleteModal();
    }
  });
}

async function init() {
  wireEvents();

  if (!isSupabaseConfigured()) {
    showAuthScreen();
    return;
  }

  try {
    const session = await getActiveAdminSession();
    if (session) {
      showDashboard(session);
      await refreshAll();
    } else {
      showAuthScreen();
    }
  } catch (err) {
    showAuthScreen(formatErrorMessage(err));
  }
}

init();
