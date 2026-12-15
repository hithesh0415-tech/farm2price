-- Farm2Price PostgreSQL / Supabase Schema & Row Level Security (RLS)
-- Academic Year: 2026-27 | Department: VLSI | Malnad College of Engineering, Hassan

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Crop Categories (Strictly 3: Vegetables, Fruits, Grains)
CREATE TABLE IF NOT EXISTS public.crop_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug IN ('vegetables', 'fruits', 'grains')),
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0
);

-- 2. Crops (Strictly 26 predefined crops: 10 Vegetables, 8 Fruits, 8 Grains)
CREATE TABLE IF NOT EXISTS public.crops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.crop_categories(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  default_unit TEXT NOT NULL CHECK (default_unit IN ('₹/Kg', '₹/Quintal'))
);

-- 3. Districts (Strictly 5 Karnataka districts)
CREATE TABLE IF NOT EXISTS public.districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug IN ('hubballi', 'davanagere', 'bengaluru', 'mysuru', 'kolar')),
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL
);

-- 4. Markets / APMCs (Strictly 5 APMC markets mapped 1-to-1 to the 5 districts)
CREATE TABLE IF NOT EXISTS public.markets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES public.districts(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL
);

-- 5. Admin Accounts (Linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.admin_accounts (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'Farm2Price Administrator',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Market Prices (Starts with ZERO records; populated only by authorized admins)
CREATE TABLE IF NOT EXISTS public.market_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE RESTRICT,
  market_id UUID NOT NULL REFERENCES public.markets(id) ON DELETE RESTRICT,
  min_price NUMERIC(12, 2) NOT NULL CHECK (min_price > 0),
  max_price NUMERIC(12, 2) NOT NULL CHECK (max_price >= min_price),
  modal_price NUMERIC(12, 2) NOT NULL CHECK (modal_price >= min_price AND modal_price <= max_price),
  unit TEXT NOT NULL CHECK (unit IN ('₹/Kg', '₹/Quintal')),
  price_date DATE NOT NULL,
  remarks TEXT DEFAULT '',
  updated_by_admin_id UUID REFERENCES public.admin_accounts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_crop_market_date UNIQUE (crop_id, market_id, price_date)
);

-- 7. Price Update History (Audit trail)
CREATE TABLE IF NOT EXISTS public.price_update_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  market_price_id UUID,
  crop_id UUID NOT NULL REFERENCES public.crops(id) ON DELETE RESTRICT,
  market_id UUID NOT NULL REFERENCES public.markets(id) ON DELETE RESTRICT,
  price_date DATE NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE', 'CSV_IMPORT')),
  previous_value JSONB,
  new_value JSONB,
  admin_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Contact Messages
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function to check active admin status
CREATE OR REPLACE FUNCTION public.is_farm2price_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_accounts
    WHERE id = auth.uid() AND is_active = TRUE
  );
$$;

-- Enable Row Level Security (RLS)
ALTER TABLE public.crop_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.markets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_update_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
CREATE POLICY "Public read categories" ON public.crop_categories FOR SELECT USING (true);
CREATE POLICY "Public read crops" ON public.crops FOR SELECT USING (true);
CREATE POLICY "Public read districts" ON public.districts FOR SELECT USING (true);
CREATE POLICY "Public read markets" ON public.markets FOR SELECT USING (true);
CREATE POLICY "Public read market prices" ON public.market_prices FOR SELECT USING (true);

-- Contact form public insert
CREATE POLICY "Public insert contact messages" ON public.contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "Admin read contact messages" ON public.contact_messages FOR SELECT USING (public.is_farm2price_admin());

-- Admin-only policies for market_prices
CREATE POLICY "Admin insert prices" ON public.market_prices FOR INSERT WITH CHECK (public.is_farm2price_admin());
CREATE POLICY "Admin update prices" ON public.market_prices FOR UPDATE USING (public.is_farm2price_admin());
CREATE POLICY "Admin delete prices" ON public.market_prices FOR DELETE USING (public.is_farm2price_admin());

-- Admin-only policies for history & admin_accounts
CREATE POLICY "Admin read history" ON public.price_update_history FOR SELECT USING (public.is_farm2price_admin());
CREATE POLICY "Admin insert history" ON public.price_update_history FOR INSERT WITH CHECK (public.is_farm2price_admin());
CREATE POLICY "Admin read self" ON public.admin_accounts FOR SELECT USING (auth.uid() = id);

-- Seed Reference Data: Categories
INSERT INTO public.crop_categories (slug, name_en, name_kn, image_url, sort_order) VALUES
  ('vegetables', 'Vegetables', 'ತರಕಾರಿಗಳು', '/images/cat-vegetables.jpg', 1),
  ('fruits', 'Fruits', 'ಹಣ್ಣುಗಳು', '/images/cat-fruits.jpg', 2),
  ('grains', 'Grains', 'ಧಾನ್ಯಗಳು', '/images/cat-grains.jpg', 3)
ON CONFLICT (slug) DO NOTHING;

-- Seed Reference Data: 5 Districts & 5 APMC Markets
INSERT INTO public.districts (slug, name_en, name_kn) VALUES
  ('hubballi', 'Hubballi', 'ಹುಬ್ಬಳ್ಳಿ'),
  ('davanagere', 'Davanagere', 'ದಾವಣಗೆರೆ'),
  ('bengaluru', 'Bengaluru', 'ಬೆಂಗಳೂರು'),
  ('mysuru', 'Mysuru', 'ಮೈಸೂರು'),
  ('kolar', 'Kolar', 'ಕೋಲಾರ')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.markets (district_id, slug, name_en, name_kn)
SELECT d.id, m.slug, m.name_en, m.name_kn
FROM (VALUES
  ('hubballi', 'amargol-apmc', 'Amargol APMC', 'ಅಮರಗೋಳ ಎಪಿಎಂಸಿ'),
  ('davanagere', 'davanagere-apmc', 'Davanagere APMC', 'ದಾವಣಗೆರೆ ಎಪಿಎಂಸಿ'),
  ('bengaluru', 'yeshwanthpur-apmc', 'Yeshwanthpur APMC', 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ'),
  ('mysuru', 'bandipalya-apmc', 'Bandipalya APMC', 'ಬಂಡಿಪಾಳ್ಯ ಎಪಿಎಂಸಿ'),
  ('kolar', 'kolar-apmc', 'Kolar APMC', 'ಕೋಲಾರ ಎಪಿಎಂಸಿ')
) AS m(dist_slug, slug, name_en, name_kn)
JOIN public.districts d ON d.slug = m.dist_slug
ON CONFLICT (slug) DO NOTHING;

-- Seed Reference Data: 26 Predefined Crops (10 Vegetables, 8 Fruits, 8 Grains)
INSERT INTO public.crops (category_id, slug, name_en, name_kn, default_unit)
SELECT c.id, cr.slug, cr.name_en, cr.name_kn, cr.default_unit
FROM (VALUES
  -- Vegetables (10)
  ('vegetables', 'tomato', 'Tomato', 'ಟೊಮೆಟೊ', '₹/Kg'),
  ('vegetables', 'onion', 'Onion', 'ಈರುಳ್ಳಿ', '₹/Kg'),
  ('vegetables', 'potato', 'Potato', 'ಆಲೂಗಡ್ಡೆ', '₹/Kg'),
  ('vegetables', 'carrot', 'Carrot', 'ಕ್ಯಾರೆಟ್', '₹/Kg'),
  ('vegetables', 'beans', 'Beans', 'ಬೀನ್ಸ್', '₹/Kg'),
  ('vegetables', 'cabbage', 'Cabbage', 'ಎಲೆಕೋಸು', '₹/Kg'),
  ('vegetables', 'brinjal', 'Brinjal', 'ಬದನೆಕಾಯಿ', '₹/Kg'),
  ('vegetables', 'green-chilli', 'Green Chilli', 'ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ', '₹/Kg'),
  ('vegetables', 'cauliflower', 'Cauliflower', 'ಹೂಕೋಸು', '₹/Kg'),
  ('vegetables', 'ladies-finger', 'Ladies Finger', 'ಬೆಂಡೆಕಾಯಿ', '₹/Kg'),
  -- Fruits (8)
  ('fruits', 'banana', 'Banana', 'ಬಾಳೆಹಣ್ಣು', '₹/Kg'),
  ('fruits', 'apple', 'Apple', 'ಸೇಬು', '₹/Kg'),
  ('fruits', 'mango', 'Mango', 'ಮಾವಿನಹಣ್ಣು', '₹/Kg'),
  ('fruits', 'grapes', 'Grapes', 'ದ್ರಾಕ್ಷಿ', '₹/Kg'),
  ('fruits', 'orange', 'Orange', 'ಕಿತ್ತಳೆ', '₹/Kg'),
  ('fruits', 'papaya', 'Papaya', 'ಪಪ್ಪಾಯಿ', '₹/Kg'),
  ('fruits', 'watermelon', 'Watermelon', 'ಕಲ್ಲಂಗಡಿ', '₹/Kg'),
  ('fruits', 'pomegranate', 'Pomegranate', 'ದಾಳಿಂಬೆ', '₹/Kg'),
  -- Grains (8)
  ('grains', 'rice', 'Rice', 'ಅಕ್ಕಿ', '₹/Quintal'),
  ('grains', 'ragi', 'Ragi', 'ರಾಗಿ', '₹/Quintal'),
  ('grains', 'jowar', 'Jowar', 'ಜೋಳ', '₹/Quintal'),
  ('grains', 'maize', 'Maize', 'ಮೆಕ್ಕೆಜೋಳ', '₹/Quintal'),
  ('grains', 'wheat', 'Wheat', 'ಗೋಧಿ', '₹/Quintal'),
  ('grains', 'paddy', 'Paddy', 'ಭತ್ತ', '₹/Quintal'),
  ('grains', 'toor-dal', 'Toor Dal', 'ತೊಗರಿ ಬೇಳೆ', '₹/Quintal'),
  ('grains', 'green-gram', 'Green Gram', 'ಹೆಸರುಕಾಳು', '₹/Quintal')
) AS cr(cat_slug, slug, name_en, name_kn, default_unit)
JOIN public.crop_categories c ON c.slug = cr.cat_slug
ON CONFLICT (slug) DO NOTHING;
