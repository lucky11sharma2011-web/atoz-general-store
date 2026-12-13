-- A to Z General Store (Daltonganj) — Complete Quick-Commerce Schema
-- Run this SQL in your Supabase SQL Editor

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  address TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  saved_addresses JSONB DEFAULT '[]'::jsonb,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'owner', 'rider')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Store Settings Table (single-row config)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  store_name TEXT NOT NULL DEFAULT 'A to Z General Store',
  logo_url TEXT NOT NULL DEFAULT '/icon-192.svg',
  delivery_time TEXT NOT NULL DEFAULT '15 mins',
  delivery_tagline TEXT NOT NULL DEFAULT '15 Min Delivery in Polpol',
  ribbon_marquee TEXT DEFAULT 'Free Delivery above ₹199 in Polpol, Daltonganj • Fresh Groceries, Dairy & Daily Essentials!',
  banner_title TEXT NOT NULL DEFAULT 'Superfast Grocery Delivery in Daltonganj!',
  banner_subtitle TEXT NOT NULL DEFAULT 'Fresh vegetables, dairy, snacks & daily needs at your doorstep.',
  banner_image_url TEXT NOT NULL DEFAULT 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80',
  shop_upi_id TEXT DEFAULT 'atozstore@upi',
  shop_upi_qr_url TEXT,
  ticker_notice TEXT DEFAULT 'Free Delivery above ₹199 • Free Gift on orders above ₹499 in Daltonganj!',
  free_gift_above NUMERIC(10, 2) NOT NULL DEFAULT 499,
  free_gift_title TEXT DEFAULT 'Free 1L Cold Drink / Masala Pack',
  min_order_free_delivery NUMERIC(10, 2) NOT NULL DEFAULT 199,
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 25,
  store_lat DOUBLE PRECISION NOT NULL DEFAULT 24.0419,
  store_lng DOUBLE PRECISION NOT NULL DEFAULT 84.0725,
  delivery_radius_km DOUBLE PRECISION NOT NULL DEFAULT 5,
  allowed_area_name TEXT NOT NULL DEFAULT 'Daltonganj',
  store_phone TEXT DEFAULT '9811223344',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 3. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  mrp NUMERIC(10, 2) NOT NULL CHECK (mrp >= 0),
  cost_price NUMERIC(10, 2) DEFAULT 0,
  image_url TEXT NOT NULL,
  image_url_2 TEXT,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  stock_qty INTEGER NOT NULL DEFAULT 25,
  description TEXT DEFAULT '',
  highlights TEXT[] DEFAULT '{}',
  keywords TEXT[] DEFAULT '{}',
  variants JSONB DEFAULT '[]'::jsonb,
  is_flash_deal BOOLEAN NOT NULL DEFAULT FALSE,
  flash_deal_ends_at TIMESTAMPTZ,
  is_ration_combo BOOLEAN NOT NULL DEFAULT FALSE,
  bulk_min_qty INTEGER,
  bulk_price NUMERIC(10, 2),
  expiry_date DATE,
  barcode TEXT,
  is_loose BOOLEAN NOT NULL DEFAULT FALSE,
  price_per_unit NUMERIC(10, 2),
  weight_rate_unit TEXT CHECK (weight_rate_unit IN ('kg', '100g')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Coupons Table
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('flat', 'percent')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  customer_lat DOUBLE PRECISION,
  customer_lng DOUBLE PRECISION,
  maps_url TEXT,
  items JSONB NOT NULL,
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  coupon_code TEXT,
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  order_profit NUMERIC(10, 2) DEFAULT 0,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('COD', 'UPI')),
  payment_status TEXT NOT NULL DEFAULT 'Not Required' CHECK (payment_status IN ('Not Required', 'Pending Verification', 'Verified', 'Rejected')),
  payment_screenshot_url TEXT,
  delivery_otp TEXT,
  otp_verified BOOLEAN NOT NULL DEFAULT FALSE,
  empty_jar_return BOOLEAN NOT NULL DEFAULT FALSE,
  rider_cash_settled BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Placed' CHECK (status IN ('Placed', 'Packing', 'Out for Delivery', 'Delivered')),
  custom_note TEXT DEFAULT '',
  out_of_stock_pref TEXT NOT NULL DEFAULT 'Call me',
  delivery_slot TEXT NOT NULL DEFAULT 'Instant',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Product Requests Table (when search has 0 results)
CREATE TABLE IF NOT EXISTS public.product_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  query TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Web Push Subscriptions Table (for true lock-screen notifications)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'owner', 'rider')),
  endpoint TEXT NOT NULL UNIQUE,
  subscription JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Admin Invites Table + manage_admin_role RPC
CREATE TABLE IF NOT EXISTS public.admin_invites (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read admin_invites" ON public.admin_invites FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Owners manage admin_invites" ON public.admin_invites FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);

CREATE OR REPLACE FUNCTION public.manage_admin_role(target_email TEXT, make_admin BOOLEAN)
RETURNS VOID AS $$
DECLARE
  clean_email TEXT := lower(trim(target_email));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner') THEN
    RAISE EXCEPTION 'Only owners can manage admin roles';
  END IF;

  IF make_admin THEN
    INSERT INTO public.admin_invites (email) VALUES (clean_email) ON CONFLICT (email) DO NOTHING;
    UPDATE public.profiles SET role = 'owner' WHERE lower(email) = clean_email;
  ELSE
    DELETE FROM public.admin_invites WHERE lower(email) = clean_email;
    UPDATE public.profiles SET role = 'customer' WHERE lower(email) = clean_email;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 10. Rider Invites Table + manage_rider_role RPC
CREATE TABLE IF NOT EXISTS public.rider_invites (
  email TEXT PRIMARY KEY,
  rider_name TEXT,
  rider_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.rider_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read rider_invites" ON public.rider_invites FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Owners manage rider_invites" ON public.rider_invites FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);

CREATE OR REPLACE FUNCTION public.manage_rider_role(
  target_email TEXT,
  r_name TEXT,
  r_phone TEXT,
  make_rider BOOLEAN
)
RETURNS VOID AS $$
DECLARE
  clean_email TEXT := lower(trim(target_email));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner') THEN
    RAISE EXCEPTION 'Only owners can manage delivery riders';
  END IF;

  IF make_rider THEN
    INSERT INTO public.rider_invites (email, rider_name, rider_phone)
    VALUES (clean_email, nullif(trim(r_name), ''), nullif(trim(r_phone), ''))
    ON CONFLICT (email) DO UPDATE
      SET rider_name = COALESCE(EXCLUDED.rider_name, public.rider_invites.rider_name),
          rider_phone = COALESCE(EXCLUDED.rider_phone, public.rider_invites.rider_phone);

    UPDATE public.profiles
    SET role = 'rider',
        full_name = COALESCE(nullif(trim(r_name), ''), full_name),
        phone = COALESCE(nullif(trim(r_phone), ''), phone)
    WHERE lower(email) = clean_email;
  ELSE
    DELETE FROM public.rider_invites WHERE lower(email) = clean_email;
    UPDATE public.profiles SET role = 'customer' WHERE lower(email) = clean_email AND role = 'rider';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Profiles Policies (non-recursive so role === 'owner' always resolves cleanly)
DROP POLICY IF EXISTS "Users view own profile or owner views all" ON public.profiles;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users update own profile or owner updates" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Push Subscriptions Policies
CREATE POLICY "Users manage own push subscriptions" ON public.push_subscriptions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Public Read Policies
CREATE POLICY "Public read store_settings" ON public.store_settings FOR SELECT USING (TRUE);
CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (TRUE);
CREATE POLICY "Public read products" ON public.products FOR SELECT USING (TRUE);
CREATE POLICY "Public read coupons" ON public.coupons FOR SELECT USING (TRUE);

-- Owner Management Policies
DROP POLICY IF EXISTS "Owners update store_settings" ON public.store_settings;
CREATE POLICY "Owners manage store_settings" ON public.store_settings FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);
CREATE POLICY "Owners manage categories" ON public.categories FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);
CREATE POLICY "Owners manage products" ON public.products FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);
CREATE POLICY "Owners manage coupons" ON public.coupons FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);

-- Orders Policies
CREATE POLICY "Customers, Owners, Riders view orders" ON public.orders FOR SELECT USING (
  customer_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('owner', 'rider'))
);
CREATE POLICY "Customers create orders" ON public.orders FOR INSERT WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Owners and Riders update orders" ON public.orders FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('owner', 'rider'))
);
CREATE POLICY "Owners delete orders" ON public.orders FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);

-- Product Requests Policies
CREATE POLICY "Anyone authenticated can insert product_requests" ON public.product_requests FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Owners view product_requests" ON public.product_requests FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);

-- Auto-create profile on Google OAuth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, referral_code, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    'ATOZ-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 5)),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings;

-- Storage Buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('product-images', 'product-images', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', TRUE) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read product-images" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Owners upload product-images" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'product-images' AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);
CREATE POLICY "Owners delete product-images" ON storage.objects FOR DELETE USING (
  bucket_id = 'product-images' AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);

CREATE POLICY "Public read payment-proofs" ON storage.objects FOR SELECT USING (bucket_id = 'payment-proofs');
CREATE POLICY "Authenticated upload payment-proofs" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'payment-proofs' AND auth.uid() IS NOT NULL
);
CREATE POLICY "Owners delete payment-proofs" ON storage.objects FOR DELETE USING (
  bucket_id = 'payment-proofs' AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
);
