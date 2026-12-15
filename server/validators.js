const UNIT_MAP = new Map([
  ['₹/kg', '₹/Kg'],
  ['â‚¹/kg', '₹/Kg'],
  ['rs/kg', '₹/Kg'],
  ['inr/kg', '₹/Kg'],
  ['kg', '₹/Kg'],
  ['per kg', '₹/Kg'],
  ['₹/quintal', '₹/Quintal'],
  ['â‚¹/quintal', '₹/Quintal'],
  ['rs/quintal', '₹/Quintal'],
  ['inr/quintal', '₹/Quintal'],
  ['quintal', '₹/Quintal'],
  ['per quintal', '₹/Quintal'],
]);

export function normalizeUnit(raw) {
  if (!raw) return null;
  const key = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');
  return UNIT_MAP.get(key) || null;
}

export function isValidIsoDate(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function normalizeDateInput(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (isValidIsoDate(s)) return s;
  // Support DD-MM-YYYY or DD/MM/YYYY common in Indian spreadsheets
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (isValidIsoDate(candidate)) return candidate;
  }
  return null;
}

export function buildCatalogLookupFromCatalog(catalog) {
  const { categories, crops, districts, markets } = catalog;

  const categoryByKey = new Map();
  for (const cat of categories) {
    categoryByKey.set(cat.slug.toLowerCase(), cat);
    categoryByKey.set(cat.name_en.toLowerCase(), cat);
    categoryByKey.set(cat.name_kn.toLowerCase(), cat);
  }

  const cropByKey = new Map();
  for (const crop of crops) {
    cropByKey.set(String(crop.id), crop);
    cropByKey.set(crop.slug.toLowerCase(), crop);
    cropByKey.set(crop.name_en.toLowerCase(), crop);
    cropByKey.set(crop.name_kn.toLowerCase(), crop);
  }

  const districtByKey = new Map();
  for (const dist of districts) {
    districtByKey.set(String(dist.id), dist);
    districtByKey.set(dist.slug.toLowerCase(), dist);
    districtByKey.set(dist.name_en.toLowerCase(), dist);
    districtByKey.set(dist.name_kn.toLowerCase(), dist);
  }

  const marketByKey = new Map();
  for (const mkt of markets) {
    marketByKey.set(String(mkt.id), mkt);
    marketByKey.set(mkt.slug.toLowerCase(), mkt);
    marketByKey.set(mkt.name_en.toLowerCase(), mkt);
    marketByKey.set(mkt.name_kn.toLowerCase(), mkt);
  }

  return { categories, crops, districts, markets, categoryByKey, cropByKey, districtByKey, marketByKey };
}

export function buildCatalogLookup(db) {
  const categories = db.prepare('SELECT * FROM crop_categories').all();
  const crops = db.prepare(`
    SELECT c.*, cc.slug AS category_slug, cc.name_en AS category_name_en, cc.name_kn AS category_name_kn
    FROM crops c
    JOIN crop_categories cc ON cc.id = c.category_id
  `).all();
  const districts = db.prepare('SELECT * FROM districts').all();
  const markets = db.prepare(`
    SELECT m.*, d.slug AS district_slug, d.name_en AS district_name_en, d.name_kn AS district_name_kn
    FROM markets m
    JOIN districts d ON d.id = m.district_id
  `).all();

  return buildCatalogLookupFromCatalog({ categories, crops, districts, markets });
}

export function validatePricePayload(raw, lookup) {
  const errors = [];

  const cropInput = raw.cropId ?? raw.crop ?? raw.crop_name ?? raw.cropName ?? '';
  const cropKey = String(cropInput).trim().toLowerCase();
  const crop = lookup.cropByKey.get(cropKey);
  if (!crop) {
    errors.push(`Invalid or unsupported crop: "${cropInput || '(empty)'}". Only the 26 predefined crops are allowed.`);
  }

  const categoryInput = raw.category ?? raw.category_name ?? raw.categoryName ?? '';
  if (categoryInput) {
    const catKey = String(categoryInput).trim().toLowerCase();
    const category = lookup.categoryByKey.get(catKey);
    if (!category) {
      errors.push(`Invalid crop category: "${categoryInput}". Must be Vegetables, Fruits, or Grains.`);
    } else if (crop && category.id !== crop.category_id) {
      errors.push(`Crop "${crop.name_en}" belongs to "${crop.category_name_en}", not "${category.name_en}".`);
    }
  }

  const districtInput = raw.districtId ?? raw.district ?? raw.district_name ?? raw.districtName ?? '';
  const marketInput = raw.marketId ?? raw.market ?? raw.market_name ?? raw.marketName ?? '';

  const district = districtInput ? lookup.districtByKey.get(String(districtInput).trim().toLowerCase()) : null;
  if (districtInput && !district) {
    errors.push(`Invalid district: "${districtInput}". Only Hubballi, Davanagere, Bengaluru, Mysuru, and Kolar are allowed.`);
  }

  let market = marketInput ? lookup.marketByKey.get(String(marketInput).trim().toLowerCase()) : null;
  if (!market && !marketInput && district) {
    // Allow matching the district's single APMC market when district is given without explicit market name in single form,
    // though CSV validation requires market or resolves strictly if matching.
    market = lookup.markets.find((m) => m.district_id === district.id) || null;
  }

  if (!market) {
    errors.push(`Invalid or missing APMC market: "${marketInput || '(empty)'}".`);
  } else if (district && market.district_id !== district.id) {
    errors.push(`Market "${market.name_en}" does not belong to district "${district.name_en}".`);
  }

  const minPrice = Number(raw.minPrice ?? raw.min_price);
  const maxPrice = Number(raw.maxPrice ?? raw.max_price);
  const modalPrice = Number(raw.modalPrice ?? raw.modal_price);

  if (!Number.isFinite(minPrice) || minPrice <= 0) {
    errors.push('Minimum price must be a positive number.');
  }
  if (!Number.isFinite(maxPrice) || maxPrice <= 0) {
    errors.push('Maximum price must be a positive number.');
  }
  if (!Number.isFinite(modalPrice) || modalPrice <= 0) {
    errors.push('Modal price must be a positive number.');
  }
  if (Number.isFinite(minPrice) && Number.isFinite(maxPrice) && maxPrice < minPrice) {
    errors.push('Maximum price cannot be less than minimum price.');
  }
  if (
    Number.isFinite(minPrice) &&
    Number.isFinite(maxPrice) &&
    Number.isFinite(modalPrice) &&
    (modalPrice < minPrice || modalPrice > maxPrice)
  ) {
    errors.push('Modal price must be between minimum price and maximum price.');
  }

  const unitRaw = raw.unit ?? raw.price_unit ?? '';
  const unit = normalizeUnit(unitRaw);
  if (!unit) {
    errors.push(`Invalid unit "${unitRaw || '(empty)'}". Must be "₹/Kg" or "₹/Quintal".`);
  }

  const dateRaw = raw.priceDate ?? raw.price_date ?? '';
  const priceDate = normalizeDateInput(dateRaw);
  if (!priceDate) {
    errors.push(`Invalid price date "${dateRaw || '(empty)'}". Use YYYY-MM-DD format.`);
  }

  const remarks = raw.remarks !== undefined && raw.remarks !== null ? String(raw.remarks).trim().slice(0, 300) : '';

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      crop_id: crop.id,
      crop_name_en: crop.name_en,
      category_name_en: crop.category_name_en,
      market_id: market.id,
      market_name_en: market.name_en,
      district_id: market.district_id,
      district_name_en: market.district_name_en,
      min_price: Math.round(minPrice * 100) / 100,
      max_price: Math.round(maxPrice * 100) / 100,
      modal_price: Math.round(modalPrice * 100) / 100,
      unit,
      price_date: priceDate,
      remarks,
    },
  };
}
