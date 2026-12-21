import { CATEGORIES, CROPS, DISTRICTS, MARKETS } from './seedData.js';
import { hashPassword } from './cryptoUtils.js';
import { buildCatalogLookupFromCatalog, validatePricePayload } from './validators.js';

function buildStaticCatalog() {
  const categories = CATEGORIES.map((cat, idx) => ({
    id: idx + 1,
    slug: cat.slug,
    name_en: cat.name_en,
    name_kn: cat.name_kn,
    image_url: cat.image_url,
    sort_order: cat.sort_order,
  }));

  const catBySlug = new Map(categories.map((c) => [c.slug, c]));

  const crops = CROPS.map((cr, idx) => {
    const cat = catBySlug.get(cr.category_slug);
    return {
      id: idx + 1,
      category_id: cat.id,
      category_slug: cat.slug,
      category_name_en: cat.name_en,
      category_name_kn: cat.name_kn,
      slug: cr.slug,
      name_en: cr.name_en,
      name_kn: cr.name_kn,
      default_unit: cr.default_unit,
    };
  });

  const districts = DISTRICTS.map((dist, idx) => ({
    id: idx + 1,
    slug: dist.slug,
    name_en: dist.name_en,
    name_kn: dist.name_kn,
  }));

  const distBySlug = new Map(districts.map((d) => [d.slug, d]));

  const markets = MARKETS.map((mkt, idx) => {
    const dist = distBySlug.get(mkt.district_slug);
    return {
      id: idx + 1,
      district_id: dist.id,
      district_slug: dist.slug,
      district_name_en: dist.name_en,
      district_name_kn: dist.name_kn,
      slug: mkt.slug,
      name_en: mkt.name_en,
      name_kn: mkt.name_kn,
    };
  });

  return { categories, crops, districts, markets };
}

export function makePriceDocId(cropId, marketId, priceDate) {
  return `${cropId}_${marketId}_${priceDate}`;
}

export function createFirestoreStore(firestore) {
  const staticCatalog = buildStaticCatalog();
  const cropById = new Map(staticCatalog.crops.map((c) => [c.id, c]));
  const marketById = new Map(staticCatalog.markets.map((m) => [m.id, m]));

  let initPromise = null;
  let lastSyncedAdminKey = '';

  async function ensureInitialized() {
    if (!initPromise) {
      initPromise = (async () => {
        // Seed reference catalog documents once if missing
        const catSnap = await firestore.collection('crop_categories').limit(1).get();
        if (catSnap.empty) {
          const batch = firestore.batch();
          for (const cat of staticCatalog.categories) {
            batch.set(firestore.collection('crop_categories').doc(cat.slug), cat);
          }
          for (const crop of staticCatalog.crops) {
            batch.set(firestore.collection('crops').doc(crop.slug), crop);
          }
          for (const dist of staticCatalog.districts) {
            batch.set(firestore.collection('districts').doc(dist.slug), dist);
          }
          for (const mkt of staticCatalog.markets) {
            batch.set(firestore.collection('markets').doc(mkt.slug), mkt);
          }
          await batch.commit();
        }
      })().catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    await initPromise;

    // Ensure admin account from secrets/env is synced
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    const adminKey = `${adminEmail}:${adminPassword}`;
    if (adminEmail && adminPassword && adminKey !== lastSyncedAdminKey) {
      const adminRef = firestore.collection('admin_accounts').doc(adminEmail);
      const snap = await adminRef.get();
      const passwordHash = hashPassword(adminPassword);
      const allAdmins = await firestore.collection('admin_accounts').get();
      const batch = firestore.batch();
      for (const doc of allAdmins.docs) {
        if (doc.id !== adminEmail) {
          batch.update(doc.ref, { is_active: 0 });
        }
      }
      if (!snap.exists) {
        batch.set(adminRef, {
          id: adminEmail,
          email: adminEmail,
          password_hash: passwordHash,
          full_name: 'Farm2Price Administrator',
          is_active: 1,
          created_at: new Date().toISOString(),
        });
      } else {
        batch.update(adminRef, {
          password_hash: passwordHash,
          is_active: 1,
        });
      }
      await batch.commit();
      lastSyncedAdminKey = adminKey;
    }
  }

  function hydratePriceDoc(docSnap) {
    const data = docSnap.data();
    const crop = cropById.get(Number(data.crop_id));
    const market = marketById.get(Number(data.market_id));
    if (!crop || !market) return null;
    return {
      id: docSnap.id,
      crop_id: crop.id,
      crop_slug: crop.slug,
      crop_name_en: crop.name_en,
      crop_name_kn: crop.name_kn,
      category_id: crop.category_id,
      category_slug: crop.category_slug,
      category_name_en: crop.category_name_en,
      category_name_kn: crop.category_name_kn,
      district_id: market.district_id,
      district_slug: market.district_slug,
      district_name_en: market.district_name_en,
      district_name_kn: market.district_name_kn,
      market_id: market.id,
      market_slug: market.slug,
      market_name_en: market.name_en,
      market_name_kn: market.name_kn,
      min_price: Number(data.min_price),
      max_price: Number(data.max_price),
      modal_price: Number(data.modal_price),
      unit: data.unit,
      price_date: data.price_date,
      remarks: data.remarks || '',
      created_at: data.created_at,
      updated_at: data.updated_at,
    };
  }

  return {
    async getCatalog() {
      await ensureInitialized();
      return staticCatalog;
    },

    async getAdminByEmail(email) {
      await ensureInitialized();
      const doc = await firestore.collection('admin_accounts').doc(String(email).trim().toLowerCase()).get();
      if (!doc.exists) return null;
      return { id: doc.id, ...doc.data() };
    },

    async getAdminByIdAndEmail(id, email) {
      await ensureInitialized();
      const doc = await firestore.collection('admin_accounts').doc(String(email).trim().toLowerCase()).get();
      if (!doc.exists || doc.id !== String(id)) return null;
      return { id: doc.id, ...doc.data() };
    },

    async listPrices({
      district = '',
      market = '',
      category = '',
      crop = '',
      search = '',
      date = '',
      dateFrom = '',
      dateTo = '',
      sortBy = 'price_date',
      sortOrder = 'desc',
    } = {}) {
      await ensureInitialized();
      const snap = await firestore.collection('market_prices').get();
      const allRows = snap.docs.map(hydratePriceDoc).filter(Boolean);

      let latestPriceDate = null;
      let lastUpdatedAt = null;
      for (const r of allRows) {
        if (!latestPriceDate || r.price_date > latestPriceDate) latestPriceDate = r.price_date;
        if (!lastUpdatedAt || r.updated_at > lastUpdatedAt) lastUpdatedAt = r.updated_at;
      }

      const filtered = allRows.filter((row) => {
        if (district && district !== 'all') {
          if (row.district_slug !== district && row.district_name_en.toLowerCase() !== district.toLowerCase()) {
            return false;
          }
        }
        if (market && market !== 'all') {
          if (row.market_slug !== market && row.market_name_en.toLowerCase() !== market.toLowerCase()) {
            return false;
          }
        }
        if (category && category !== 'all') {
          if (row.category_slug !== category && row.category_name_en.toLowerCase() !== category.toLowerCase()) {
            return false;
          }
        }
        if (crop && crop !== 'all') {
          if (
            row.crop_slug !== crop &&
            row.crop_name_en.toLowerCase() !== crop.toLowerCase() &&
            String(row.crop_id) !== String(crop)
          ) {
            return false;
          }
        }
        if (search && String(search).trim() !== '') {
          const q = String(search).trim().toLowerCase();
          const hit =
            row.crop_name_en.toLowerCase().includes(q) ||
            row.crop_name_kn.toLowerCase().includes(q) ||
            row.district_name_en.toLowerCase().includes(q) ||
            row.market_name_en.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (date && row.price_date !== date) return false;
        if (dateFrom && row.price_date < dateFrom) return false;
        if (dateTo && row.price_date > dateTo) return false;
        return true;
      });

      const dir = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
      const keyMap = {
        price_date: (r) => r.price_date,
        updated_at: (r) => r.updated_at,
        crop: (r) => r.crop_name_en,
        category: (r) => r.category_name_en,
        district: (r) => r.district_name_en,
        market: (r) => r.market_name_en,
        min_price: (r) => r.min_price,
        max_price: (r) => r.max_price,
        modal_price: (r) => r.modal_price,
      };
      const getVal = keyMap[sortBy] || keyMap.price_date;

      filtered.sort((a, b) => {
        const va = getVal(a);
        const vb = getVal(b);
        if (va < vb) return -1 * dir;
        if (va > vb) return 1 * dir;
        return b.updated_at.localeCompare(a.updated_at);
      });

      return {
        prices: filtered,
        meta: {
          totalRecords: allRows.length,
          latestPriceDate,
          lastUpdatedAt,
        },
      };
    },

    async comparePrices({ crop, date = '' }) {
      await ensureInitialized();
      const cropLower = String(crop).toLowerCase();
      const cropRow = staticCatalog.crops.find(
        (c) => c.slug === crop || c.name_en.toLowerCase() === cropLower || String(c.id) === String(crop)
      );
      if (!cropRow) return null;

      const snap = await firestore
        .collection('market_prices')
        .where('crop_id', '==', cropRow.id)
        .get();
      const cropRecords = snap.docs.map(hydratePriceDoc).filter(Boolean);

      const availableDates = Array.from(new Set(cropRecords.map((r) => r.price_date))).sort((a, b) =>
        b.localeCompare(a)
      );
      const targetDate = date || availableDates[0] || null;

      const recordByMarketId = new Map();
      if (targetDate) {
        for (const r of cropRecords) {
          if (r.price_date === targetDate) {
            recordByMarketId.set(r.market_id, {
              id: r.id,
              min_price: r.min_price,
              max_price: r.max_price,
              modal_price: r.modal_price,
              unit: r.unit,
              price_date: r.price_date,
              remarks: r.remarks,
              updated_at: r.updated_at,
            });
          }
        }
      }

      const comparison = staticCatalog.markets.map((mkt) => ({
        market_id: mkt.id,
        market_slug: mkt.slug,
        market_name_en: mkt.name_en,
        market_name_kn: mkt.name_kn,
        district_id: mkt.district_id,
        district_slug: mkt.district_slug,
        district_name_en: mkt.district_name_en,
        district_name_kn: mkt.district_name_kn,
        record: recordByMarketId.get(mkt.id) || null,
      }));

      const history = [...cropRecords]
        .sort((a, b) => a.price_date.localeCompare(b.price_date) || a.market_id - b.market_id)
        .map((r) => ({
          id: r.id,
          market_id: r.market_id,
          market_name_en: r.market_name_en,
          market_name_kn: r.market_name_kn,
          district_name_en: r.district_name_en,
          district_name_kn: r.district_name_kn,
          min_price: r.min_price,
          max_price: r.max_price,
          modal_price: r.modal_price,
          unit: r.unit,
          price_date: r.price_date,
          updated_at: r.updated_at,
        }));

      return {
        crop: cropRow,
        selectedDate: targetDate,
        availableDates,
        comparison,
        history,
      };
    },

    async createContactMessage({ name, email, subject, message }) {
      await ensureInitialized();
      const createdAt = new Date().toISOString();
      const docRef = await firestore.collection('contact_messages').add({
        name,
        email,
        subject,
        message,
        created_at: createdAt,
      });
      return { id: docRef.id, createdAt };
    },

    async getStats() {
      await ensureInitialized();
      const today = new Date().toISOString().slice(0, 10);
      const [priceSnap, histCountSnap, msgCountSnap] = await Promise.all([
        firestore.collection('market_prices').get(),
        firestore.collection('price_update_history').count().get(),
        firestore.collection('contact_messages').count().get(),
      ]);

      let todayPrices = 0;
      const cropsSet = new Set();
      const marketsSet = new Set();
      let latestDate = null;
      let lastUpdated = null;

      for (const doc of priceSnap.docs) {
        const d = doc.data();
        if (d.price_date === today) todayPrices += 1;
        cropsSet.add(d.crop_id);
        marketsSet.add(d.market_id);
        if (!latestDate || d.price_date > latestDate) latestDate = d.price_date;
        if (!lastUpdated || d.updated_at > lastUpdated) lastUpdated = d.updated_at;
      }

      return {
        totalPrices: priceSnap.size,
        todayPrices,
        cropsCovered: cropsSet.size,
        marketsCovered: marketsSet.size,
        latestDate,
        lastUpdated,
        totalHistory: histCountSnap.data().count,
        totalMessages: msgCountSnap.data().count,
      };
    },

    async createOrOverwritePrice(raw, admin) {
      await ensureInitialized();
      const lookup = buildCatalogLookupFromCatalog(staticCatalog);
      const { valid, errors, normalized } = validatePricePayload(raw, lookup);
      if (!valid) return { status: 400, body: { error: errors[0], errors } };

      const docId = makePriceDocId(normalized.crop_id, normalized.market_id, normalized.price_date);
      const docRef = firestore.collection('market_prices').doc(docId);
      const snap = await docRef.get();
      const overwrite = Boolean(raw?.overwrite);
      const now = new Date().toISOString();

      if (snap.exists && !overwrite) {
        return {
          status: 409,
          body: {
            error: `A price record already exists for ${normalized.crop_name_en} at ${normalized.market_name_en} on ${normalized.price_date}.`,
            duplicate: true,
            existingId: docId,
          },
        };
      }

      if (snap.exists && overwrite) {
        const existing = { id: snap.id, ...snap.data() };
        const updatedData = {
          crop_id: normalized.crop_id,
          market_id: normalized.market_id,
          min_price: normalized.min_price,
          max_price: normalized.max_price,
          modal_price: normalized.modal_price,
          unit: normalized.unit,
          price_date: normalized.price_date,
          remarks: normalized.remarks,
          updated_by_admin_id: admin.id,
          created_at: existing.created_at || now,
          updated_at: now,
        };
        await docRef.set(updatedData);
        const updated = { id: docId, ...updatedData };
        await firestore.collection('price_update_history').add({
          market_price_id: docId,
          crop_id: normalized.crop_id,
          market_id: normalized.market_id,
          price_date: normalized.price_date,
          action: 'UPDATE',
          previous_value: JSON.stringify(existing),
          new_value: JSON.stringify(updated),
          admin_email: admin.email,
          created_at: now,
        });
        return { status: 200, body: { ok: true, action: 'UPDATE', price: updated } };
      }

      const newData = {
        crop_id: normalized.crop_id,
        market_id: normalized.market_id,
        min_price: normalized.min_price,
        max_price: normalized.max_price,
        modal_price: normalized.modal_price,
        unit: normalized.unit,
        price_date: normalized.price_date,
        remarks: normalized.remarks,
        updated_by_admin_id: admin.id,
        created_at: now,
        updated_at: now,
      };
      await docRef.set(newData);
      const inserted = { id: docId, ...newData };
      await firestore.collection('price_update_history').add({
        market_price_id: docId,
        crop_id: normalized.crop_id,
        market_id: normalized.market_id,
        price_date: normalized.price_date,
        action: 'CREATE',
        previous_value: null,
        new_value: JSON.stringify(inserted),
        admin_email: admin.email,
        created_at: now,
      });
      return { status: 201, body: { ok: true, action: 'CREATE', price: inserted } };
    },

    async updatePriceById(rawId, body, admin) {
      await ensureInitialized();
      const docId = String(rawId);
      const docRef = firestore.collection('market_prices').doc(docId);
      const snap = await docRef.get();
      if (!snap.exists) return { status: 404, body: { error: 'Price record not found.' } };

      const existing = { id: snap.id, ...snap.data() };
      const lookup = buildCatalogLookupFromCatalog(staticCatalog);
      const mergedPayload = {
        cropId: body?.cropId ?? existing.crop_id,
        marketId: body?.marketId ?? existing.market_id,
        minPrice: body?.minPrice ?? existing.min_price,
        maxPrice: body?.maxPrice ?? existing.max_price,
        modalPrice: body?.modalPrice ?? existing.modal_price,
        unit: body?.unit ?? existing.unit,
        priceDate: body?.priceDate ?? existing.price_date,
        remarks: body?.remarks ?? existing.remarks,
      };

      const { valid, errors, normalized } = validatePricePayload(mergedPayload, lookup);
      if (!valid) return { status: 400, body: { error: errors[0], errors } };

      const targetDocId = makePriceDocId(normalized.crop_id, normalized.market_id, normalized.price_date);
      const now = new Date().toISOString();
      const updatedData = {
        crop_id: normalized.crop_id,
        market_id: normalized.market_id,
        min_price: normalized.min_price,
        max_price: normalized.max_price,
        modal_price: normalized.modal_price,
        unit: normalized.unit,
        price_date: normalized.price_date,
        remarks: normalized.remarks,
        updated_by_admin_id: admin.id,
        created_at: existing.created_at || now,
        updated_at: now,
      };

      const updated = { id: targetDocId, ...updatedData };
      const historyPayload = {
        market_price_id: targetDocId,
        crop_id: normalized.crop_id,
        market_id: normalized.market_id,
        price_date: normalized.price_date,
        action: 'UPDATE',
        previous_value: JSON.stringify(existing),
        new_value: JSON.stringify(updated),
        admin_email: admin.email,
        created_at: now,
      };

      if (targetDocId !== docId) {
        const conflict = await firestore.collection('market_prices').doc(targetDocId).get();
        if (conflict.exists) {
          return {
            status: 409,
            body: {
              error: `Another record already exists for ${normalized.crop_name_en} at ${normalized.market_name_en} on ${normalized.price_date}.`,
            },
          };
        }
        const batch = firestore.batch();
        batch.set(firestore.collection('market_prices').doc(targetDocId), updatedData);
        batch.delete(docRef);
        batch.set(firestore.collection('price_update_history').doc(), historyPayload);
        await batch.commit();
      } else {
        const batch = firestore.batch();
        batch.set(docRef, updatedData);
        batch.set(firestore.collection('price_update_history').doc(), historyPayload);
        await batch.commit();
      }
      return { status: 200, body: { ok: true, price: updated } };
    },

    async deletePriceById(rawId, admin) {
      await ensureInitialized();
      const docId = String(rawId);
      const docRef = firestore.collection('market_prices').doc(docId);
      const snap = await docRef.get();
      if (!snap.exists) return { status: 404, body: { error: 'Price record not found.' } };

      const existing = { id: snap.id, ...snap.data() };
      const now = new Date().toISOString();
      await docRef.delete();
      await firestore.collection('price_update_history').add({
        market_price_id: docId,
        crop_id: existing.crop_id,
        market_id: existing.market_id,
        price_date: existing.price_date,
        action: 'DELETE',
        previous_value: JSON.stringify(existing),
        new_value: null,
        admin_email: admin.email,
        created_at: now,
      });
      return { status: 200, body: { ok: true, deletedId: docId } };
    },

    async bulkPreview(rows) {
      await ensureInitialized();
      const lookup = buildCatalogLookupFromCatalog(staticCatalog);
      const seenInFile = new Set();
      const snap = await firestore.collection('market_prices').get();
      const existingById = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));

      const previewRows = rows.map((raw, index) => {
        const { valid, errors, normalized } = validatePricePayload(raw, lookup);
        if (!valid) {
          return {
            rowNumber: index + 1,
            raw,
            status: 'invalid',
            errors,
            normalized: null,
            duplicateInDb: false,
            duplicateInFile: false,
          };
        }

        const key = makePriceDocId(normalized.crop_id, normalized.market_id, normalized.price_date);
        const duplicateInFile = seenInFile.has(key);
        seenInFile.add(key);

        const existing = existingById.get(key) || null;
        const duplicateInDb = Boolean(existing);

        return {
          rowNumber: index + 1,
          raw,
          status: duplicateInFile ? 'invalid' : duplicateInDb ? 'duplicate' : 'valid',
          errors: duplicateInFile ? ['Duplicate crop, market, and price date within the uploaded file.'] : [],
          normalized,
          duplicateInDb,
          duplicateInFile,
          existingRecord: existing
            ? {
                id: existing.id,
                min_price: existing.min_price,
                max_price: existing.max_price,
                modal_price: existing.modal_price,
                unit: existing.unit,
              }
            : null,
        };
      });

      return {
        total: previewRows.length,
        validCount: previewRows.filter((r) => r.status === 'valid').length,
        duplicateCount: previewRows.filter((r) => r.status === 'duplicate').length,
        invalidCount: previewRows.filter((r) => r.status === 'invalid').length,
        rows: previewRows,
      };
    },

    async bulkImport(rows, duplicateMode, admin) {
      await ensureInitialized();
      const lookup = buildCatalogLookupFromCatalog(staticCatalog);
      const seenInFile = new Set();
      const now = new Date().toISOString();

      const snap = await firestore.collection('market_prices').get();
      const existingById = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      let failed = 0;
      const errors = [];

      const ops = [];

      rows.forEach((raw, index) => {
        const { valid, errors: rowErrors, normalized } = validatePricePayload(raw, lookup);
        if (!valid) {
          failed += 1;
          errors.push({ rowNumber: index + 1, errors: rowErrors });
          return;
        }

        const docId = makePriceDocId(normalized.crop_id, normalized.market_id, normalized.price_date);
        if (seenInFile.has(docId)) {
          failed += 1;
          errors.push({ rowNumber: index + 1, errors: ['Duplicate record inside file'] });
          return;
        }
        seenInFile.add(docId);

        const existing = existingById.get(docId);
        if (existing) {
          if (duplicateMode === 'skip') {
            skipped += 1;
            return;
          }
          const updatedData = {
            crop_id: normalized.crop_id,
            market_id: normalized.market_id,
            min_price: normalized.min_price,
            max_price: normalized.max_price,
            modal_price: normalized.modal_price,
            unit: normalized.unit,
            price_date: normalized.price_date,
            remarks: normalized.remarks,
            updated_by_admin_id: admin.id,
            created_at: existing.created_at || now,
            updated_at: now,
          };
          ops.push({
            type: 'set',
            ref: firestore.collection('market_prices').doc(docId),
            data: updatedData,
          });
          ops.push({
            type: 'set',
            ref: firestore.collection('price_update_history').doc(),
            data: {
              market_price_id: docId,
              crop_id: normalized.crop_id,
              market_id: normalized.market_id,
              price_date: normalized.price_date,
              action: 'UPDATE',
              previous_value: JSON.stringify(existing),
              new_value: JSON.stringify({ id: docId, ...updatedData }),
              admin_email: admin.email,
              created_at: now,
            },
          });
          updated += 1;
        } else {
          const newData = {
            crop_id: normalized.crop_id,
            market_id: normalized.market_id,
            min_price: normalized.min_price,
            max_price: normalized.max_price,
            modal_price: normalized.modal_price,
            unit: normalized.unit,
            price_date: normalized.price_date,
            remarks: normalized.remarks,
            updated_by_admin_id: admin.id,
            created_at: now,
            updated_at: now,
          };
          ops.push({
            type: 'set',
            ref: firestore.collection('market_prices').doc(docId),
            data: newData,
          });
          ops.push({
            type: 'set',
            ref: firestore.collection('price_update_history').doc(),
            data: {
              market_price_id: docId,
              crop_id: normalized.crop_id,
              market_id: normalized.market_id,
              price_date: normalized.price_date,
              action: 'CSV_IMPORT',
              previous_value: null,
              new_value: JSON.stringify({ id: docId, ...newData }),
              admin_email: admin.email,
              created_at: now,
            },
          });
          inserted += 1;
        }
      });

      // Commit in Firestore batches of max 450 operations
      for (let i = 0; i < ops.length; i += 450) {
        const chunk = ops.slice(i, i + 450);
        const batch = firestore.batch();
        for (const op of chunk) {
          batch.set(op.ref, op.data);
        }
        await batch.commit();
      }

      return { ok: true, inserted, updated, skipped, failed, errors };
    },

    async getHistory() {
      await ensureInitialized();
      const snap = await firestore
        .collection('price_update_history')
        .orderBy('created_at', 'desc')
        .limit(250)
        .get();

      return snap.docs.map((doc) => {
        const h = doc.data();
        const crop = cropById.get(Number(h.crop_id));
        const market = marketById.get(Number(h.market_id));
        return {
          id: doc.id,
          ...h,
          crop_name_en: crop?.name_en || '',
          crop_name_kn: crop?.name_kn || '',
          market_name_en: market?.name_en || '',
          market_name_kn: market?.name_kn || '',
          district_name_en: market?.district_name_en || '',
          district_name_kn: market?.district_name_kn || '',
        };
      });
    },

    async getContactMessages() {
      await ensureInitialized();
      const snap = await firestore
        .collection('contact_messages')
        .orderBy('created_at', 'desc')
        .get();
      return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    },
  };
}
