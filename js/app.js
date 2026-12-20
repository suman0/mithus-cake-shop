/**
 * Public Storefront Controller — Mithu's Cake Shop
 * Dynamically renders shop settings, hero banners, 100% veg highlight,
 * cake catalog, category filters, About Us, Contact, Footer, and WhatsApp links.
 */
import {
  fetchProducts,
  fetchSiteSettings,
  subscribeToStorefrontChanges,
} from './supabase-service.js';
import {
  buildWhatsAppGeneralUrl,
  buildWhatsAppOrderUrl,
  escapeHtml,
  formatPrice,
  normalizeHeroBanners,
  sanitizeExternalUrl,
  sanitizeUrl,
} from './utils.js';

const WHATSAPP_ICON = `
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm5.78 13.99c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.25-4.81-4.18-4.96-4.38-.15-.19-1.19-1.58-1.19-3.01 0-1.43.75-2.14 1.02-2.43.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.59.82 2.02.9 2.17.07.15.12.32.02.51-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.3-.13.6.17.29.76 1.26 1.64 2.04 1.13 1 2.08 1.31 2.37 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.29.39-.24.66-.14.27.1 1.72.81 2.02.96.29.15.49.22.56.34.07.12.07.7-.17 1.38Z"/>
  </svg>
`;

const state = {
  settings: null,
  products: [],
  activeCategory: 'All',
  bannerIndex: 0,
  bannerTimer: null,
  revealObserver: null,
};

function setText(id, text) {
  const el = document.getElementById(id);
  if (el && text !== undefined && text !== null) {
    el.textContent = text;
  }
}

function setHref(id, href) {
  const el = document.getElementById(id);
  if (!el) return;
  if (href) {
    el.href = href;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

function applySettings(settings) {
  state.settings = settings;
  const shopName = settings.shop_name || "Mithu's Cake Shop";
  const tagline = settings.tagline || 'Made with Love, Baked with Happiness.';

  document.title = `${shopName} — 100% Pure Vegetarian Cakes`;

  const logoUrl = sanitizeUrl(settings.logo_url, 'assets/images/logo-mithu.svg');
  const shopLogo = document.getElementById('shop-logo');
  const footerLogo = document.getElementById('footer-logo');
  if (shopLogo) {
    shopLogo.src = logoUrl;
    shopLogo.alt = `${shopName} logo`;
  }
  if (footerLogo) {
    footerLogo.src = logoUrl;
    footerLogo.alt = shopName;
  }

  setText('header-shop-name', shopName);
  setText('hero-shop-name', shopName);
  setText('footer-shop-name', shopName);
  setText('hero-tagline', tagline);
  setText('footer-tagline', tagline);
  setText('hero-eyebrow', settings.hero_eyebrow || 'Handcrafted Fresh Daily');
  setText('hero-subtitle', settings.hero_subtitle);

  // 100% Veg highlight
  const vegTitle = settings.veg_badge_title || '100% VEG – PURE VEGETARIAN CAKES';
  setText('announce-text', vegTitle);
  setText('veg-heading', vegTitle);
  setText('veg-subtitle', settings.veg_badge_subtitle);

  // About Us
  setText('about-heading', settings.about_title);
  setText('about-text', settings.about_text);
  const aboutImg = document.getElementById('about-image');
  if (aboutImg) {
    aboutImg.src = sanitizeUrl(settings.about_image_url, 'assets/images/hero-banner-2.jpg');
    aboutImg.alt = `Freshly baked vegetarian cakes at ${shopName}`;
  }

  const highlightsEl = document.getElementById('about-highlights');
  if (highlightsEl && Array.isArray(settings.about_highlights)) {
    highlightsEl.innerHTML = settings.about_highlights
      .filter((item) => item && item.title)
      .map(
        (item) => `
          <div class="highlight-item">
            <h3 class="highlight-item__title">${escapeHtml(item.title)}</h3>
            <p class="highlight-item__detail">${escapeHtml(item.detail || '')}</p>
          </div>
        `
      )
      .join('');
  }

  // Contact & WhatsApp links
  const waUrl = buildWhatsAppGeneralUrl({
    number: settings.whatsapp_number,
    greeting: settings.whatsapp_greeting,
  });
  setHref('header-whatsapp-btn', waUrl);
  setHref('hero-whatsapp-btn', waUrl);
  setHref('contact-whatsapp-btn', waUrl);
  setHref('floating-whatsapp', waUrl);

  const phoneEl = document.getElementById('contact-phone');
  if (phoneEl) {
    phoneEl.textContent = settings.contact_phone || '';
    const digits = String(settings.contact_phone || '').replace(/[^\d+]/g, '');
    phoneEl.href = digits ? `tel:${digits}` : '#contact';
  }

  const emailEl = document.getElementById('contact-email');
  if (emailEl) {
    emailEl.textContent = settings.contact_email || '';
    emailEl.href = settings.contact_email ? `mailto:${settings.contact_email}` : '#contact';
  }

  setText('contact-address', settings.contact_address || '');
  setText('contact-hours', settings.contact_hours || '');

  // Social links
  setHref('social-instagram', sanitizeExternalUrl(settings.instagram_url));
  setHref('social-facebook', sanitizeExternalUrl(settings.facebook_url));
  setHref('social-youtube', sanitizeExternalUrl(settings.youtube_url));

  // Footer copyright
  const year = new Date().getFullYear();
  setText('footer-copy', `© ${year} ${shopName}. All rights reserved.`);
  setText('footer-note', settings.footer_note || 'Baked fresh with love for every sweet celebration.');

  // Update structured data JSON-LD for SEO
  const schemaEl = document.getElementById('bakery-schema');
  if (schemaEl) {
    const banners = normalizeHeroBanners(settings.hero_banner_urls);
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Bakery',
      name: shopName,
      description: `${tagline} 100% pure vegetarian egg-free cakes baked fresh to order.`,
      image: banners[0]?.url || 'assets/images/hero-banner-1.jpg',
      telephone: settings.contact_phone || undefined,
      email: settings.contact_email || undefined,
      address: settings.contact_address || undefined,
      openingHours: settings.contact_hours || undefined,
      servesCuisine: 'Pure Vegetarian Bakery & Cakes',
    };
    schemaEl.textContent = JSON.stringify(schema);
  }

  renderHeroSlider(normalizeHeroBanners(settings.hero_banner_urls));
}

function renderHeroSlider(banners) {
  const slidesEl = document.getElementById('hero-slides');
  const dotsEl = document.getElementById('hero-dots');
  if (!slidesEl || !dotsEl) return;

  if (state.bannerTimer) {
    window.clearInterval(state.bannerTimer);
    state.bannerTimer = null;
  }

  const list =
    banners.length > 0
      ? banners
      : [{ url: 'assets/images/hero-banner-1.jpg', alt: "Mithu's Cake Shop banner" }];

  state.bannerIndex = 0;

  slidesEl.innerHTML = list
    .map(
      (b, idx) => `
        <div
          class="hero-slide ${idx === 0 ? 'is-active' : ''}"
          role="img"
          aria-label="${escapeHtml(b.alt || 'Featured cake')}"
          style="background-image: url('${escapeHtml(b.url)}');"
        ></div>
      `
    )
    .join('');

  if (list.length <= 1) {
    dotsEl.innerHTML = '';
    return;
  }

  dotsEl.innerHTML = list
    .map(
      (_, idx) => `
        <button
          type="button"
          class="hero-dot ${idx === 0 ? 'is-active' : ''}"
          aria-label="Show banner ${idx + 1}"
          data-slide-index="${idx}"
        ></button>
      `
    )
    .join('');

  const showSlide = (nextIdx) => {
    state.bannerIndex = (nextIdx + list.length) % list.length;
    slidesEl.querySelectorAll('.hero-slide').forEach((el, i) => {
      el.classList.toggle('is-active', i === state.bannerIndex);
    });
    dotsEl.querySelectorAll('.hero-dot').forEach((el, i) => {
      el.classList.toggle('is-active', i === state.bannerIndex);
    });
  };

  dotsEl.querySelectorAll('.hero-dot').forEach((btn) => {
    btn.addEventListener('click', () => {
      showSlide(Number(btn.dataset.slideIndex));
      if (state.bannerTimer) {
        window.clearInterval(state.bannerTimer);
        state.bannerTimer = window.setInterval(() => showSlide(state.bannerIndex + 1), 6000);
      }
    });
  });

  state.bannerTimer = window.setInterval(() => showSlide(state.bannerIndex + 1), 6000);
}

function renderCategories() {
  const filterBar = document.getElementById('category-filters');
  if (!filterBar) return;

  const uniqueCats = Array.from(
    new Set(state.products.map((p) => (p.category || '').trim()).filter(Boolean))
  );

  if (uniqueCats.length <= 1) {
    filterBar.innerHTML = '';
    return;
  }

  const categories = ['All', ...uniqueCats];
  if (!categories.includes(state.activeCategory)) {
    state.activeCategory = 'All';
  }

  filterBar.innerHTML = categories
    .map(
      (cat) => `
        <button
          type="button"
          role="tab"
          aria-selected="${cat === state.activeCategory}"
          class="filter-chip ${cat === state.activeCategory ? 'is-active' : ''}"
          data-category="${escapeHtml(cat)}"
        >
          ${escapeHtml(cat)}
        </button>
      `
    )
    .join('');

  filterBar.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.category;
      renderCategories();
      renderProducts();
    });
  });
}

function renderProducts() {
  const grid = document.getElementById('products-grid');
  const emptyEl = document.getElementById('products-empty');
  if (!grid || !emptyEl) return;

  const settings = state.settings || {};
  const currency = settings.currency_symbol || '₹';

  const filtered =
    state.activeCategory === 'All'
      ? state.products
      : state.products.filter((p) => (p.category || '').trim() === state.activeCategory);

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;
  grid.innerHTML = filtered
    .map((product) => {
      const priceText = formatPrice(product.price, currency);
      const imageUrl = sanitizeUrl(product.image_url, 'assets/images/cake-rose-strawberry.jpg');
      const waUrl = buildWhatsAppOrderUrl({
        number: settings.whatsapp_number,
        shopName: settings.shop_name,
        productName: product.name,
        priceText,
        priceLabel: product.price_label,
      });

      return `
        <article class="product-card reveal is-visible" data-product-id="${escapeHtml(product.id)}">
          <div class="product-card__media" data-open-product="${escapeHtml(product.id)}" role="button" tabindex="0" aria-label="View details for ${escapeHtml(product.name)}">
            <img
              class="product-card__img"
              src="${escapeHtml(imageUrl)}"
              alt="${escapeHtml(product.name)} — 100% Vegetarian Cake"
              loading="lazy"
            />
            <span class="product-veg-tag">
              <span class="veg-symbol veg-symbol--sm" aria-hidden="true"><span></span></span>
              100% Veg
            </span>
            ${product.is_featured ? '<span class="product-featured-tag">Bestseller</span>' : ''}
          </div>

          <div class="product-card__body">
            <span class="product-card__category">${escapeHtml(product.category || 'Signature Cakes')}</span>
            <h3 class="product-card__title" data-open-product="${escapeHtml(product.id)}">${escapeHtml(product.name)}</h3>
            <p class="product-card__desc">${escapeHtml(product.description || 'Freshly baked 100% vegetarian cake made to order.')}</p>

            <div class="product-card__footer">
              <div class="product-card__price-wrap">
                <span class="product-card__price">${escapeHtml(priceText)}</span>
                ${product.price_label ? `<span class="product-card__unit">${escapeHtml(product.price_label)}</span>` : ''}
              </div>
              <a
                href="${escapeHtml(waUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn--whatsapp btn--full"
              >
                ${WHATSAPP_ICON}
                Order on WhatsApp
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-open-product]').forEach((trigger) => {
    const open = () => {
      const product = state.products.find((p) => String(p.id) === trigger.dataset.openProduct);
      if (product) openProductModal(product);
    };
    trigger.addEventListener('click', open);
    if (trigger.getAttribute('role') === 'button') {
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    }
  });
}

function openProductModal(product) {
  const modal = document.getElementById('product-modal');
  if (!modal) return;
  const settings = state.settings || {};
  const currency = settings.currency_symbol || '₹';
  const priceText = formatPrice(product.price, currency);
  const imageUrl = sanitizeUrl(product.image_url, 'assets/images/cake-rose-strawberry.jpg');
  const waUrl = buildWhatsAppOrderUrl({
    number: settings.whatsapp_number,
    shopName: settings.shop_name,
    productName: product.name,
    priceText,
    priceLabel: product.price_label,
  });

  const img = document.getElementById('modal-product-image');
  img.src = imageUrl;
  img.alt = product.name;

  setText('modal-product-category', product.category || 'Signature Cakes');
  setText('modal-product-title', product.name);
  setText('modal-product-price', priceText);
  setText('modal-product-unit', product.price_label || '');
  setText('modal-product-desc', product.description || 'Freshly baked 100% vegetarian cake made to order.');
  setHref('modal-whatsapp-btn', waUrl);

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeProductModal() {
  const modal = document.getElementById('product-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

function setupUiInteractions() {
  // Sticky header shadow
  const header = document.getElementById('site-header');
  const onScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile nav drawer
  const navToggle = document.getElementById('nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (navToggle && mobileNav) {
    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      mobileNav.hidden = expanded;
    });
    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navToggle.setAttribute('aria-expanded', 'false');
        mobileNav.hidden = true;
      });
    });
  }

  // Modal close handlers
  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', closeProductModal);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeProductModal();
  });

  // Smooth scroll reveal observer
  if ('IntersectionObserver' in window) {
    state.revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            state.revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach((el) => state.revealObserver.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }
}

async function loadData() {
  try {
    const [settingsRes, productsRes] = await Promise.all([
      fetchSiteSettings(),
      fetchProducts({ includeUnavailable: false }),
    ]);
    applySettings(settingsRes.data);
    state.products = productsRes.data;
    renderCategories();
    renderProducts();
  } catch (err) {
    console.error('Failed to load storefront data:', err);
  }
}

async function init() {
  setupUiInteractions();
  await loadData();

  // Live sync: when admin edits products or settings in Supabase, reflect automatically
  subscribeToStorefrontChanges(async (table) => {
    try {
      if (table === 'settings') {
        const res = await fetchSiteSettings();
        applySettings(res.data);
        renderProducts(); // Refresh WhatsApp order messages if shop name / number changed
      } else {
        const res = await fetchProducts({ includeUnavailable: false });
        state.products = res.data;
        renderCategories();
        renderProducts();
      }
    } catch (err) {
      console.warn('Live update refresh failed:', err);
    }
  });
}

init();
