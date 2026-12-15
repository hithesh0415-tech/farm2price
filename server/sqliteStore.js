import { buildCatalogLookup, validatePricePayload } from './validators.js';

export function createSqliteStore(db) {
  return {
    getCatalog() {
      const categories = db.prepare('SELECT * FROM crop_categories ORDER BY sort_order ASC').all();
      const crops = db.prepare(`
        SELECT c.*, cc.slug AS category_slug, cc.name_en AS category_name_en, cc.name_kn AS category_name_kn
        FROM crops c
        JOIN crop_categories cc ON cc.id = c.category_id
        ORDER BY cc.sort_order ASC, c.id ASC
      `).all();
      const districts = db.prepare('SELECT * FROM districts ORDER BY id ASC').all();
      const markets = db.prepare(`
        SELECT m.*, d.slug AS district_slug, d.name_en AS district_name_en, d.name_kn AS district_name_kn
        FROM markets m
        JOIN districts d ON d.id = m.district_id
        ORDER BY m.id ASC
      `).all();
      return { categories, crops, districts, markets };
    },

    getAdminByEmail(email) {
      return db
        .prepare('SELECT id, email, password_hash, full_name, is_active FROM admin_accounts WHERE email = ?')
        .get(email);
    },

    getAdminByIdAndEmail(id, email) {
      return db
        .prepare('SELECT id, email, full_name, is_active FROM admin_accounts WHERE id = ? AND email = ?')
        .get(Number(id), email);
    },

    listPrices({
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
      const conditions = [];
      const params = [];

      if (district && district !== 'all') {
        conditions.push('(d.slug = ? OR LOWER(d.name_en) = LOWER(?))');
        params.push(district, district);
      }
      if (market && market !== 'all') {
        conditions.push('(m.slug = ? OR LOWER(m.name_en) = LOWER(?))');
        params.push(market, market);
      }
      if (category && category !== 'all') {
        conditions.push('(cc.slug = ? OR LOWER(cc.name_en) = LOWER(?))');
        params.push(category, category);
      }
      if (crop && crop !== 'all') {
        conditions.push('(c.slug = ? OR LOWER(c.name_en) = LOWER(?) OR CAST(c.id AS TEXT) = ?)');
        params.push(crop, crop, crop);
      }
      if (search && String(search).trim() !== '') {
        const q = `%${String(search).trim().toLowerCase()}%`;
        conditions.push(
          '(LOWER(c.name_en) LIKE ? OR LOWER(c.name_kn) LIKE ? OR LOWER(d.name_en) LIKE ? OR LOWER(m.name_en) LIKE ?)'
        );
        params.push(q, q, q, q);
      }
      if (date) {
        conditions.push('mp.price_date = ?');
        params.push(date);
      }
      if (dateFrom) {
        conditions.push('mp.price_date >= ?');
        params.push(dateFrom);
      }
      if (dateTo) {
        conditions.push('mp.price_date <= ?');
        params.push(dateTo);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const sortColumns = {
        price_date: 'mp.price_date',
        updated_at: 'mp.updated_at',
        crop: 'c.name_en',
        category: 'cc.name_en',
        district: 'd.name_en',
        market: 'm.name_en',
        min_price: 'mp.min_price',
        max_price: 'mp.max_price',
        modal_price: 'mp.modal_price',
      };
      const sortCol = sortColumns[sortBy] || 'mp.price_date';
      const order = String(sortOrder).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

      const rows = db.prepare(`
        SELECT
          mp.id,
          mp.crop_id,
          c.slug AS crop_slug,
          c.name_en AS crop_name_en,
          c.name_kn AS crop_name_kn,
          cc.id AS category_id,
          cc.slug AS category_slug,
          cc.name_en AS category_name_en,
          cc.name_kn AS category_name_kn,
          d.id AS district_id,
          d.slug AS district_slug,
          d.name_en AS district_name_en,
          d.name_kn AS district_name_kn,
          mp.market_id,
          m.slug AS market_slug,
          m.name_en AS market_name_en,
          m.name_kn AS market_name_kn,
          mp.min_price,
          mp.max_price,
          mp.modal_price,
          mp.unit,
          mp.price_date,
          mp.remarks,
          mp.created_at,
          mp.updated_at
        FROM market_prices mp
        JOIN crops c ON c.id = mp.crop_id
        JOIN crop_categories cc ON cc.id = c.category_id
        JOIN markets m ON m.id = mp.market_id
        JOIN districts d ON d.id = m.district_id
        ${whereClause}
        ORDER BY ${sortCol} ${order}, mp.updated_at DESC
      `).all(...params);

      const meta = db.prepare(`
        SELECT
          COUNT(*) AS total_records,
          MAX(price_date) AS latest_price_date,
          MAX(updated_at) AS last_updated_at
        FROM market_prices
      `).get();

      return {
        prices: rows,
        meta: {
          totalRecords: meta?.total_records || 0,
          latestPriceDate: meta?.latest_price_date || null,
          lastUpdatedAt: meta?.last_updated_at || null,
        },
      };
    },

    comparePrices({ crop, date = '' }) {
      const cropRow = db.prepare(`
        SELECT c.*, cc.slug AS category_slug, cc.name_en AS category_name_en, cc.name_kn AS category_name_kn
        FROM crops c
        JOIN crop_categories cc ON cc.id = c.category_id
        WHERE c.slug = ? OR LOWER(c.name_en) = LOWER(?) OR CAST(c.id AS TEXT) = ?
      `).get(crop, crop, crop);

      if (!cropRow) return null;

      const allMarkets = db.prepare(`
        SELECT m.*, d.slug AS district_slug, d.name_en AS district_name_en, d.name_kn AS district_name_kn
        FROM markets m
        JOIN districts d ON d.id = m.district_id
        ORDER BY m.id ASC
      `).all();

      const availableDates = db.prepare(`
        SELECT DISTINCT price_date
        FROM market_prices
        WHERE crop_id = ?
        ORDER BY price_date DESC
      `).all(cropRow.id).map((r) => r.price_date);

      const targetDate = date || availableDates[0] || null;
      let comparison;

      if (targetDate) {
        const dateRecords = db.prepare(`
          SELECT mp.*
          FROM market_prices mp
          WHERE mp.crop_id = ? AND mp.price_date = ?
        `).all(cropRow.id, targetDate);

        const recordByMarketId = new Map(dateRecords.map((r) => [r.market_id, r]));
        comparison = allMarkets.map((mkt) => ({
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
      } else {
        comparison = allMarkets.map((mkt) => ({
          market_id: mkt.id,
          market_slug: mkt.slug,
          market_name_en: mkt.name_en,
          market_name_kn: mkt.name_kn,
          district_id: mkt.district_id,
          district_slug: mkt.district_slug,
          district_name_en: mkt.district_name_en,
          district_name_kn: mkt.district_name_kn,
          record: null,
        }));
      }

      const historyRows = db.prepare(`
        SELECT
          mp.id,
          mp.market_id,
          m.name_en AS market_name_en,
          m.name_kn AS market_name_kn,
          d.name_en AS district_name_en,
          d.name_kn AS district_name_kn,
          mp.min_price,
          mp.max_price,
          mp.modal_price,
          mp.unit,
          mp.price_date,
          mp.updated_at
        FROM market_prices mp
        JOIN markets m ON m.id = mp.market_id
        JOIN districts d ON d.id = m.district_id
        WHERE mp.crop_id = ?
        ORDER BY mp.price_date ASC, m.id ASC
      `).all(cropRow.id);

      return {
        crop: cropRow,
        selectedDate: targetDate,
        availableDates,
        comparison,
        history: historyRows,
      };
    },

    createContactMessage({ name, email, subject, message }) {
      const createdAt = new Date().toISOString();
      const result = db.prepare(`
        INSERT INTO contact_messages (name, email, subject, message, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(name, email, subject, message, createdAt);
      return { id: result.lastInsertRowid, createdAt };
    },

    getStats() {
      const today = new Date().toISOString().slice(0, 10);
      const totalPrices = db.prepare('SELECT COUNT(*) AS count FROM market_prices').get().count;
      const todayPrices = db.prepare('SELECT COUNT(*) AS count FROM market_prices WHERE price_date = ?').get(today).count;
      const cropsCovered = db.prepare('SELECT COUNT(DISTINCT crop_id) AS count FROM market_prices').get().count;
      const marketsCovered = db.prepare('SELECT COUNT(DISTINCT market_id) AS count FROM market_prices').get().count;
      const latestMeta = db.prepare('SELECT MAX(price_date) AS latestDate, MAX(updated_at) AS lastUpdated FROM market_prices').get();
      const totalHistory = db.prepare('SELECT COUNT(*) AS count FROM price_update_history').get().count;
      const totalMessages = db.prepare('SELECT COUNT(*) AS count FROM contact_messages').get().count;

      return {
        totalPrices,
        todayPrices,
        cropsCovered,
        marketsCovered,
        latestDate: latestMeta?.latestDate || null,
        lastUpdated: latestMeta?.lastUpdated || null,
        totalHistory,
        totalMessages,
      };
    },

    createOrOverwritePrice(raw, admin) {
      const lookup = buildCatalogLookup(db);
      const { valid, errors, normalized } = validatePricePayload(raw, lookup);
      if (!valid) return { status: 400, body: { error: errors[0], errors } };

      const existing = db.prepare(`
        SELECT * FROM market_prices
        WHERE crop_id = ? AND market_id = ? AND price_date = ?
      `).get(normalized.crop_id, normalized.market_id, normalized.price_date);

      const overwrite = Boolean(raw?.overwrite);
      const now = new Date().toISOString();

      if (existing && !overwrite) {
        return {
          status: 409,
          body: {
            error: `A price record already exists for ${normalized.crop_name_en} at ${normalized.market_name_en} on ${normalized.price_date}.`,
            duplicate: true,
            existingId: existing.id,
          },
        };
      }

      if (existing && overwrite) {
        db.prepare(`
          UPDATE market_prices
          SET min_price = ?, max_price = ?, modal_price = ?, unit = ?, remarks = ?, updated_by_admin_id = ?, updated_at = ?
          WHERE id = ?
        `).run(
          normalized.min_price,
          normalized.max_price,
          normalized.modal_price,
          normalized.unit,
          normalized.remarks,
          admin.id,
          now,
          existing.id
        );
        const updated = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(existing.id);
        db.prepare(`
          INSERT INTO price_update_history (market_price_id, crop_id, market_id, price_date, action, previous_value, new_value, admin_email, created_at)
          VALUES (?, ?, ?, ?, 'UPDATE', ?, ?, ?, ?)
        `).run(
          existing.id,
          normalized.crop_id,
          normalized.market_id,
          normalized.price_date,
          JSON.stringify(existing),
          JSON.stringify(updated),
          admin.email,
          now
        );
        return { status: 200, body: { ok: true, action: 'UPDATE', price: updated } };
      }

      const result = db.prepare(`
        INSERT INTO market_prices (crop_id, market_id, min_price, max_price, modal_price, unit, price_date, remarks, updated_by_admin_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        normalized.crop_id,
        normalized.market_id,
        normalized.min_price,
        normalized.max_price,
        normalized.modal_price,
        normalized.unit,
        normalized.price_date,
        normalized.remarks,
        admin.id,
        now,
        now
      );
      const inserted = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(result.lastInsertRowid);
      db.prepare(`
        INSERT INTO price_update_history (market_price_id, crop_id, market_id, price_date, action, previous_value, new_value, admin_email, created_at)
        VALUES (?, ?, ?, ?, 'CREATE', NULL, ?, ?, ?)
      `).run(
        inserted.id,
        normalized.crop_id,
        normalized.market_id,
        normalized.price_date,
        JSON.stringify(inserted),
        admin.email,
        now
      );
      return { status: 201, body: { ok: true, action: 'CREATE', price: inserted } };
    },

    updatePriceById(rawId, body, admin) {
      const id = Number(rawId);
      const existing = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(id);
      if (!existing) return { status: 404, body: { error: 'Price record not found.' } };

      const lookup = buildCatalogLookup(db);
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

      const conflict = db.prepare(`
        SELECT id FROM market_prices
        WHERE crop_id = ? AND market_id = ? AND price_date = ? AND id != ?
      `).get(normalized.crop_id, normalized.market_id, normalized.price_date, id);

      if (conflict) {
        return {
          status: 409,
          body: {
            error: `Another record already exists for ${normalized.crop_name_en} at ${normalized.market_name_en} on ${normalized.price_date}.`,
          },
        };
      }

      const now = new Date().toISOString();
      db.prepare(`
        UPDATE market_prices
        SET crop_id = ?, market_id = ?, min_price = ?, max_price = ?, modal_price = ?, unit = ?, price_date = ?, remarks = ?, updated_by_admin_id = ?, updated_at = ?
        WHERE id = ?
      `).run(
        normalized.crop_id,
        normalized.market_id,
        normalized.min_price,
        normalized.max_price,
        normalized.modal_price,
        normalized.unit,
        normalized.price_date,
        normalized.remarks,
        admin.id,
        now,
        id
      );

      const updated = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(id);
      db.prepare(`
        INSERT INTO price_update_history (market_price_id, crop_id, market_id, price_date, action, previous_value, new_value, admin_email, created_at)
        VALUES (?, ?, ?, ?, 'UPDATE', ?, ?, ?, ?)
      `).run(
        id,
        normalized.crop_id,
        normalized.market_id,
        normalized.price_date,
        JSON.stringify(existing),
        JSON.stringify(updated),
        admin.email,
        now
      );
      return { status: 200, body: { ok: true, price: updated } };
    },

    deletePriceById(rawId, admin) {
      const id = Number(rawId);
      const existing = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(id);
      if (!existing) return { status: 404, body: { error: 'Price record not found.' } };

      const now = new Date().toISOString();
      db.prepare('DELETE FROM market_prices WHERE id = ?').run(id);
      db.prepare(`
        INSERT INTO price_update_history (market_price_id, crop_id, market_id, price_date, action, previous_value, new_value, admin_email, created_at)
        VALUES (?, ?, ?, ?, 'DELETE', ?, NULL, ?, ?)
      `).run(
        id,
        existing.crop_id,
        existing.market_id,
        existing.price_date,
        JSON.stringify(existing),
        admin.email,
        now
      );
      return { status: 200, body: { ok: true, deletedId: id } };
    },

    bulkPreview(rows) {
      const lookup = buildCatalogLookup(db);
      const seenInFile = new Set();
      const checkExisting = db.prepare('SELECT id, min_price, max_price, modal_price, unit FROM market_prices WHERE crop_id = ? AND market_id = ? AND price_date = ?');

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

        const key = `${normalized.crop_id}:${normalized.market_id}:${normalized.price_date}`;
        const duplicateInFile = seenInFile.has(key);
        seenInFile.add(key);

        const existing = checkExisting.get(normalized.crop_id, normalized.market_id, normalized.price_date);
        const duplicateInDb = Boolean(existing);

        return {
          rowNumber: index + 1,
          raw,
          status: duplicateInFile ? 'invalid' : duplicateInDb ? 'duplicate' : 'valid',
          errors: duplicateInFile ? ['Duplicate crop, market, and price date within the uploaded file.'] : [],
          normalized,
          duplicateInDb,
          duplicateInFile,
          existingRecord: existing || null,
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

    bulkImport(rows, duplicateMode, admin) {
      const lookup = buildCatalogLookup(db);
      const seenInFile = new Set();
      const now = new Date().toISOString();

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      let failed = 0;
      const errors = [];

      const checkExisting = db.prepare('SELECT * FROM market_prices WHERE crop_id = ? AND market_id = ? AND price_date = ?');
      const insertStmt = db.prepare(`
        INSERT INTO market_prices (crop_id, market_id, min_price, max_price, modal_price, unit, price_date, remarks, updated_by_admin_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const updateStmt = db.prepare(`
        UPDATE market_prices
        SET min_price = ?, max_price = ?, modal_price = ?, unit = ?, remarks = ?, updated_by_admin_id = ?, updated_at = ?
        WHERE id = ?
      `);
      const historyStmt = db.prepare(`
        INSERT INTO price_update_history (market_price_id, crop_id, market_id, price_date, action, previous_value, new_value, admin_email, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      db.exec('BEGIN IMMEDIATE');
      try {
        rows.forEach((raw, index) => {
          const { valid, errors: rowErrors, normalized } = validatePricePayload(raw, lookup);
          if (!valid) {
            failed += 1;
            errors.push({ rowNumber: index + 1, errors: rowErrors });
            return;
          }

          const key = `${normalized.crop_id}:${normalized.market_id}:${normalized.price_date}`;
          if (seenInFile.has(key)) {
            failed += 1;
            errors.push({ rowNumber: index + 1, errors: ['Duplicate record inside file'] });
            return;
          }
          seenInFile.add(key);

          const existing = checkExisting.get(normalized.crop_id, normalized.market_id, normalized.price_date);
          if (existing) {
            if (duplicateMode === 'skip') {
              skipped += 1;
              return;
            }
            updateStmt.run(
              normalized.min_price,
              normalized.max_price,
              normalized.modal_price,
              normalized.unit,
              normalized.remarks,
              admin.id,
              now,
              existing.id
            );
            const updatedRow = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(existing.id);
            historyStmt.run(
              existing.id,
              normalized.crop_id,
              normalized.market_id,
              normalized.price_date,
              'UPDATE',
              JSON.stringify(existing),
              JSON.stringify(updatedRow),
              admin.email,
              now
            );
            updated += 1;
          } else {
            const resInsert = insertStmt.run(
              normalized.crop_id,
              normalized.market_id,
              normalized.min_price,
              normalized.max_price,
              normalized.modal_price,
              normalized.unit,
              normalized.price_date,
              normalized.remarks,
              admin.id,
              now,
              now
            );
            const insertedRow = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(resInsert.lastInsertRowid);
            historyStmt.run(
              insertedRow.id,
              normalized.crop_id,
              normalized.market_id,
              normalized.price_date,
              'CSV_IMPORT',
              null,
              JSON.stringify(insertedRow),
              admin.email,
              now
            );
            inserted += 1;
          }
        });
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      return { ok: true, inserted, updated, skipped, failed, errors };
    },

    getHistory() {
      return db.prepare(`
        SELECT
          h.*,
          c.name_en AS crop_name_en,
          c.name_kn AS crop_name_kn,
          m.name_en AS market_name_en,
          m.name_kn AS market_name_kn,
          d.name_en AS district_name_en,
          d.name_kn AS district_name_kn
        FROM price_update_history h
        JOIN crops c ON c.id = h.crop_id
        JOIN markets m ON m.id = h.market_id
        JOIN districts d ON d.id = m.district_id
        ORDER BY h.created_at DESC, h.id DESC
        LIMIT 250
      `).all();
    },

    getContactMessages() {
      return db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();
    },
  };
}
