export type Language = 'en' | 'kn';

export interface Category {
  id: number;
  slug: 'vegetables' | 'fruits' | 'grains';
  name_en: string;
  name_kn: string;
  image_url: string;
  sort_order: number;
}

export interface Crop {
  id: number;
  category_id: number;
  category_slug: 'vegetables' | 'fruits' | 'grains';
  category_name_en: string;
  category_name_kn: string;
  slug: string;
  name_en: string;
  name_kn: string;
  default_unit: '₹/Kg' | '₹/Quintal';
}

export interface District {
  id: number;
  slug: string;
  name_en: string;
  name_kn: string;
}

export interface Market {
  id: number;
  district_id: number;
  district_slug: string;
  district_name_en: string;
  district_name_kn: string;
  slug: string;
  name_en: string;
  name_kn: string;
}

export interface CatalogData {
  categories: Category[];
  crops: Crop[];
  districts: District[];
  markets: Market[];
}

export interface MarketPrice {
  id: number | string;
  crop_id: number;
  crop_slug: string;
  crop_name_en: string;
  crop_name_kn: string;
  category_id: number;
  category_slug: string;
  category_name_en: string;
  category_name_kn: string;
  district_id: number;
  district_slug: string;
  district_name_en: string;
  district_name_kn: string;
  market_id: number;
  market_slug: string;
  market_name_en: string;
  market_name_kn: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  unit: '₹/Kg' | '₹/Quintal';
  price_date: string;
  remarks: string;
  created_at: string;
  updated_at: string;
}

export interface PricesResponse {
  prices: MarketPrice[];
  meta: {
    totalRecords: number;
    latestPriceDate: string | null;
    lastUpdatedAt: string | null;
  };
}

export interface ComparisonMarketRow {
  market_id: number;
  market_slug: string;
  market_name_en: string;
  market_name_kn: string;
  district_id: number;
  district_slug: string;
  district_name_en: string;
  district_name_kn: string;
  record: {
    id: number | string;
    min_price: number;
    max_price: number;
    modal_price: number;
    unit: '₹/Kg' | '₹/Quintal';
    price_date: string;
    remarks: string;
    updated_at: string;
  } | null;
}

export interface ComparisonHistoryRow {
  id: number | string;
  market_id: number;
  market_name_en: string;
  market_name_kn: string;
  district_name_en: string;
  district_name_kn: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  unit: '₹/Kg' | '₹/Quintal';
  price_date: string;
  updated_at: string;
}

export interface ComparisonResponse {
  crop: Crop;
  selectedDate: string | null;
  availableDates: string[];
  comparison: ComparisonMarketRow[];
  history: ComparisonHistoryRow[];
}

export interface AdminUser {
  id: number | string;
  email: string;
  fullName: string;
  role: 'admin';
}

export interface NormalUser {
  displayName: string;
  role: 'user';
  loggedInAt: string;
}

export interface AdminStats {
  totalPrices: number;
  todayPrices: number;
  cropsCovered: number;
  marketsCovered: number;
  latestDate: string | null;
  lastUpdated: string | null;
  totalHistory: number;
  totalMessages: number;
}

export interface PriceHistoryEntry {
  id: number | string;
  market_price_id: number | string | null;
  crop_id: number;
  market_id: number;
  price_date: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'CSV_IMPORT';
  previous_value: string | null;
  new_value: string | null;
  admin_email: string;
  created_at: string;
  crop_name_en: string;
  crop_name_kn: string;
  market_name_en: string;
  market_name_kn: string;
  district_name_en: string;
  district_name_kn: string;
}

export interface BulkPreviewRow {
  rowNumber: number;
  raw: Record<string, unknown>;
  status: 'valid' | 'duplicate' | 'invalid';
  errors: string[];
  normalized: {
    crop_id: number;
    crop_name_en: string;
    category_name_en: string;
    market_id: number;
    market_name_en: string;
    district_id: number;
    district_name_en: string;
    min_price: number;
    max_price: number;
    modal_price: number;
    unit: '₹/Kg' | '₹/Quintal';
    price_date: string;
    remarks: string;
  } | null;
  duplicateInDb: boolean;
  duplicateInFile: boolean;
  existingRecord?: {
    id: number | string;
    min_price: number;
    max_price: number;
    modal_price: number;
    unit: string;
  } | null;
}

export interface ContactMessage {
  id: number | string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}
