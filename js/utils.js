/**
 * Shared utility functions for storefront & admin dashboard.
 */

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(raw, fallback = '') {
  const value = String(raw ?? '').trim();
  if (!value) return fallback;
  // Allow relative asset paths, http(s), data:image only for previews if needed
  if (
    value.startsWith('assets/') ||
    value.startsWith('./assets/') ||
    value.startsWith('/') ||
    /^https?:\/\//i.test(value)
  ) {
    return value;
  }
  return fallback;
}

export function sanitizeExternalUrl(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

export function formatPrice(amount, currencySymbol = '₹') {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${currencySymbol}0`;
  const formatted = Number.isInteger(num)
    ? num.toLocaleString('en-IN')
    : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currencySymbol}${formatted}`;
}

export function normalizeWhatsAppNumber(raw) {
  return String(raw ?? '').replace(/\D+/g, '');
}

export function buildWhatsAppOrderUrl({ number, shopName, productName, priceText, priceLabel }) {
  const digits = normalizeWhatsAppNumber(number);
  const weightPart = priceLabel ? ` (${priceLabel})` : '';
  const message =
    `Hello ${shopName || "Mithu's Cake Shop"}! 🎂\n` +
    `I would like to order:\n` +
    `• Cake: ${productName}${weightPart}\n` +
    `• Price: ${priceText}\n\n` +
    `Please let me know availability and delivery/pickup details. Thank you!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppGeneralUrl({ number, greeting }) {
  const digits = normalizeWhatsAppNumber(number);
  const text = greeting || "Hello Mithu's Cake Shop! I would like to place a cake order.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function validateImageFile(file) {
  if (!file) return { valid: false, error: 'No file selected.' };
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { valid: false, error: 'Please upload a JPG, PNG, WebP, or GIF image.' };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return { valid: false, error: 'Image must be smaller than 5 MB.' };
  }
  return { valid: true };
}

export function sanitizeFilename(name) {
  const ext = (name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'image';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${base}-${unique}.${ext || 'jpg'}`;
}

export function normalizeHeroBanners(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') {
        return { url: sanitizeUrl(item), alt: 'Featured cake banner', headline: '' };
      }
      if (item && typeof item === 'object') {
        return {
          url: sanitizeUrl(item.url),
          alt: String(item.alt || 'Featured cake banner').trim(),
          headline: String(item.headline || '').trim(),
        };
      }
      return null;
    })
    .filter((b) => b && b.url);
}

export function showToast(message, type = 'success', duration = 3400) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `
    <span class="toast__dot" aria-hidden="true"></span>
    <span class="toast__message">${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('is-visible'));

  window.setTimeout(() => {
    toast.classList.remove('is-visible');
    window.setTimeout(() => toast.remove(), 300);
  }, duration);
}

/**
 * Friendly error message translator for Supabase errors
 */
export function formatErrorMessage(err) {
  if (!err) return 'Something went wrong. Please try again.';
  const msg = typeof err === 'string' ? err : err.message || 'Unexpected error occurred.';
  if (/invalid login credentials/i.test(msg)) {
    return 'Incorrect email or password. Please try again.';
  }
  if (/row-level security/i.test(msg)) {
    return 'Permission denied. Make sure your account is added to the admin_users table.';
  }
  if (/bucket not found/i.test(msg)) {
    return 'Storage bucket "cake-media" not found. Please run supabase/schema.sql first.';
  }
  return msg;
}
