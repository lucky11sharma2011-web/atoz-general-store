import type { Coupon, StoreSettings } from '../types/database';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 1,
  is_open: true,
  store_name: 'A to Z General Store',
  logo_url: '/icon-192.svg',
  delivery_time: '15 mins',
  delivery_tagline: '15 Min Delivery in Polpol',
  ribbon_marquee:
    'Free Delivery above ₹199 in Polpol, Daltonganj • Fresh Groceries, Dairy & Daily Essentials!',
  banner_title: 'Fresh Essentials in 15 Mins — Polpol, Daltonganj!',
  banner_subtitle: 'Free delivery above ₹199 • Best local prices & Ration Combos.',
  banner_image_url:
    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80',
  shop_upi_id: 'atozstore@upi',
  shop_upi_qr_url: '',
  ticker_notice:
    'Free Delivery above ₹199 • Free Gift on orders above ₹499 in Polpol, Daltonganj!',
  free_gift_above: 499,
  free_gift_title: 'Free 1L Cold Drink / Masala Pack',
  min_order_free_delivery: 199,
  delivery_fee: 25,
  store_lat: 24.0419,
  store_lng: 84.0725,
  delivery_radius_km: 5,
  allowed_area_name: 'Polpol, Daltonganj',
  store_phone: '9811223344',
};

export const DEFAULT_COUPONS: Coupon[] = [];
