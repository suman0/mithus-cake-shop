/**
 * Default content & sample cake menu for Mithu's Cake Shop.
 * Used as the initial visual storefront when Supabase is not yet connected,
 * and as safe field-level defaults if a setting column is empty.
 */
export const DEFAULT_SITE_SETTINGS = {
  id: 1,
  shop_name: "Mithu's Cake Shop",
  tagline: 'Made with Love, Baked with Happiness.',
  logo_url: 'assets/images/logo-mithu.svg',
  hero_eyebrow: 'Handcrafted Fresh Daily',
  hero_subtitle:
    'Artisan 100% vegetarian cakes crafted with velvety cream, real fruits, rich Belgian cocoa, and timeless homemade warmth.',
  hero_banner_urls: [
    {
      url: 'assets/images/hero-banner-1.jpg',
      alt: 'Luxury blush pink rose and strawberry celebration cake on a marble stand',
      headline: 'Celebrations Taste Sweeter Together',
    },
    {
      url: 'assets/images/hero-banner-2.jpg',
      alt: 'Assorted pastel eggless cupcakes and strawberry cream pastries',
      headline: 'Freshly Baked Happiness, Every Day',
    },
  ],
  whatsapp_number: '919876543210',
  whatsapp_greeting:
    "Hello Mithu's Cake Shop! I would love to inquire about ordering a fresh 100% veg cake.",
  veg_badge_title: '100% VEG – PURE VEGETARIAN CAKES',
  veg_badge_subtitle:
    'Every single sponge, frosting, mousse, and decoration in our kitchen is crafted completely egg-free and 100% vegetarian — so everyone at your table can celebrate freely.',
  about_title: 'Baked From the Heart, Crafted for Your Moments',
  about_text:
    "Welcome to Mithu's Cake Shop — a boutique home bakery born out of a deep passion for delicate flavors and heartfelt celebrations. Every cake is baked fresh to order using pure dairy cream, rich cocoa, seasonal fruits, and zero eggs or artificial shortcuts. From intimate birthdays to joyful milestones, we pour love into every swirl.",
  about_image_url: 'assets/images/hero-banner-2.jpg',
  about_highlights: [
    { title: '100% Egg-Free', detail: 'Dedicated pure vegetarian kitchen' },
    { title: 'Baked Fresh', detail: 'Made to order, never frozen' },
    { title: 'Premium Ingredients', detail: 'Real cream, fresh fruits & rich cocoa' },
    { title: 'Custom Designs', detail: 'Personalized for every occasion' },
  ],
  contact_phone: '+91 98765 43210',
  contact_email: 'hello@mithuscakeshop.com',
  contact_address: '12 Rose Garden Lane, Near City Park, India',
  contact_hours: 'Daily: 9:00 AM – 9:00 PM',
  instagram_url: 'https://instagram.com/',
  facebook_url: 'https://facebook.com/',
  youtube_url: 'https://youtube.com/',
  currency_symbol: '₹',
  footer_note: 'Baked fresh with love for every sweet celebration.',
};

export const DEFAULT_PRODUCTS = [
  {
    id: 'sample-1',
    name: 'Strawberry Rose Cream Cake',
    price: 850,
    price_label: '500g',
    category: 'Signature Cakes',
    description:
      'Soft vanilla sponge crowned with velvety blush buttercream swirls, fresh strawberries, white chocolate, and gold pearls.',
    image_url: 'assets/images/cake-rose-strawberry.jpg',
    is_featured: true,
    is_available: true,
    sort_order: 1,
  },
  {
    id: 'sample-2',
    name: 'Belgian Chocolate Truffle Cake',
    price: 950,
    price_label: '500g',
    category: 'Chocolate Lovers',
    description:
      'Rich eggless dark cocoa sponge drenched in glossy Belgian chocolate ganache, cocoa truffles, curls, and raspberries.',
    image_url: 'assets/images/cake-chocolate-truffle.jpg',
    is_featured: true,
    is_available: true,
    sort_order: 2,
  },
  {
    id: 'sample-3',
    name: 'Heart Red Velvet Cake',
    price: 900,
    price_label: '500g',
    category: 'Signature Cakes',
    description:
      'Charming heart-shaped crimson velvet sponge topped with silky cream cheese rosette, red crumbs, and berry glaze.',
    image_url: 'assets/images/cake-red-velvet.jpg',
    is_featured: true,
    is_available: true,
    sort_order: 3,
  },
  {
    id: 'sample-4',
    name: 'Royal Pistachio Rose Cake',
    price: 1150,
    price_label: '500g',
    category: 'Specialty Cakes',
    description:
      'Creamy eggless pistachio cream cake on a nutty biscuit base, adorned with roasted pistachio glaze and dried rose petals.',
    image_url: 'assets/images/cake-pistachio-rose.jpg',
    is_featured: true,
    is_available: true,
    sort_order: 4,
  },
  {
    id: 'sample-5',
    name: 'Fresh Blueberry Cream Tart',
    price: 1250,
    price_label: '500g',
    category: 'Specialty Cakes',
    description:
      'Delicate buttery crust filled with whipped vanilla cream custard and generously crowned with plump wild blueberries.',
    image_url: 'assets/images/cake-blueberry-cheesecake.jpg',
    is_featured: true,
    is_available: true,
    sort_order: 5,
  },
  {
    id: 'sample-6',
    name: 'Vanilla Choco-Drip Cake',
    price: 780,
    price_label: '500g',
    category: 'Classic Favorites',
    description:
      'Fluffy classic vanilla sponge wrapped in ivory buttercream, finished with dramatic dark chocolate drip and shavings.',
    image_url: 'assets/images/cake-vanilla-cream.jpg',
    is_featured: false,
    is_available: true,
    sort_order: 6,
  },
  {
    id: 'sample-7',
    name: 'Chocolate Rose Birthday Cake',
    price: 1050,
    price_label: '1 kg',
    category: 'Custom Cakes',
    description:
      'Velvety milk chocolate sponge topped with hand-piped cocoa buttercream roses, ganache drip, and custom celebration message.',
    image_url: 'assets/images/cake-chocolate-rose-bday.jpg',
    is_featured: false,
    is_available: true,
    sort_order: 7,
  },
  {
    id: 'sample-8',
    name: 'Pastel Floral Celebration Cake',
    price: 1450,
    price_label: '1 kg',
    category: 'Custom Cakes',
    description:
      'Elegant blush-pink and ivory layered celebration cake styled with fresh pastel roses — customizable in any flavor.',
    image_url: 'assets/images/cake-custom-floral.jpg',
    is_featured: true,
    is_available: true,
    sort_order: 8,
  },
];
