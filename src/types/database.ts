export type UserRole = 'customer' | 'owner' | 'rider';

export type OrderStatus = 'Placed' | 'Packing' | 'Out for Delivery' | 'Delivered';

export type PaymentMethod = 'COD' | 'UPI';

export type PaymentStatus = 'Not Required' | 'Pending Verification' | 'Verified' | 'Rejected';

export type OutOfStockPref = 'Call me' | 'Replace with similar item';

export type DeliverySlot = 'Instant' | 'Tomorrow Morning (7:00 AM – 8:00 AM)';

export type Language = 'en' | 'hi';

export type WeightRateUnit = 'kg' | '100g';

export interface SavedAddress {
  label: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
  maps_url?: string | null;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url?: string | null;
  phone: string | null;
  address: string | null;
  lat?: number | null;
  lng?: number | null;
  maps_url?: string | null;
  saved_addresses?: SavedAddress[];
  is_blocked?: boolean;
  role: UserRole;
  created_at?: string;
  updated_at?: string;
}

export interface StoreSettings {
  id: number;
  is_open: boolean;
  store_name: string;
  logo_url: string;
  delivery_time: string;
  delivery_tagline?: string | null;
  ribbon_marquee?: string | null;
  banner_title: string;
  banner_subtitle: string;
  banner_image_url: string;
  shop_upi_id: string;
  shop_upi_qr_url?: string | null;
  ticker_notice?: string | null;
  free_gift_above?: number;
  free_gift_title?: string | null;
  min_order_free_delivery: number;
  delivery_fee: number;
  store_lat: number;
  store_lng: number;
  delivery_radius_km: number;
  allowed_area_name: string;
  store_phone?: string | null;
  updated_at?: string;
}

export interface Category {
  id: string;
  name: string;
  image_url: string;
  sort_order: number;
  created_at?: string;
}

export interface ProductVariant {
  label: string;
  price: number;
  mrp: number;
}

export interface Product {
  id: string;
  category: string;
  name: string;
  unit: string;
  price: number;
  mrp: number;
  cost_price?: number;
  image_url: string;
  image_url_2?: string | null;
  in_stock: boolean;
  stock_qty: number;
  description?: string;
  highlights?: string[];
  keywords?: string[];
  variants?: ProductVariant[];
  is_flash_deal?: boolean;
  flash_deal_ends_at?: string | null;
  is_ration_combo?: boolean;
  bulk_min_qty?: number | null;
  bulk_price?: number | null;
  expiry_date?: string | null;
  barcode?: string | null;
  is_loose?: boolean;
  price_per_unit?: number | null;
  weight_rate_unit?: WeightRateUnit | null;
  created_at?: string;
  updated_at?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: 'flat' | 'percent';
  discount_value: number;
  min_order_amount: number;
  is_active: boolean;
}

export interface OrderItem {
  product_id: string;
  name: string;
  unit: string;
  price: number;
  cost_price?: number;
  quantity: number;
  image_url: string;
  barcode?: string | null;
  weight_grams?: number | null;
}

export interface Order {
  id: string;
  user_id?: string | null;
  customer_id?: string | null;
  idempotency_key?: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  customer_lat?: number | null;
  customer_lng?: number | null;
  maps_url?: string | null;
  items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code?: string | null;
  total_amount: number;
  order_profit?: number;
  payment_method: PaymentMethod;
  payment_status?: PaymentStatus;
  payment_screenshot_url?: string | null;
  delivery_otp?: string | null;
  otp_verified?: boolean;
  empty_jar_return?: boolean;
  rider_cash_settled?: boolean;
  status: OrderStatus;
  custom_note?: string;
  out_of_stock_pref?: OutOfStockPref;
  delivery_slot?: DeliverySlot;
  created_at: string;
  updated_at?: string;
}

export interface ProductRequest {
  id: string;
  customer_id: string | null;
  customer_name: string;
  query: string;
  created_at: string;
}

export type CartMap = Record<string, number>;
