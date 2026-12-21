import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  PlusCircle,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { api, apiUrl } from '../lib/api';
import {
  formatDateDisplay,
  formatDateTimeDisplay,
  formatINR,
  formatKg,
  formatQuintal,
  getDualUnitPrices,
  getTodayIso,
} from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  AdminStats,
  BulkPreviewRow,
  CatalogData,
  ContactMessage,
  MarketPrice,
  PriceHistoryEntry,
} from '../types';

type AdminTab = 'overview' | 'add' | 'upload' | 'manage' | 'history' | 'messages';

export function AdminDashboardPage() {
  const { t, pickName } = useLanguage();
  const { admin, logoutAdmin } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [history, setHistory] = useState<PriceHistoryEntry[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Price Form state
  const [formCategory, setFormCategory] = useState('vegetables');
  const [formCropId, setFormCropId] = useState<number | ''>('');
  const [formDistrictSlug, setFormDistrictSlug] = useState('hubballi');
  const [formMarketId, setFormMarketId] = useState<number | ''>('');
  const [formMinPrice, setFormMinPrice] = useState('');
  const [formMaxPrice, setFormMaxPrice] = useState('');
  const [formModalPrice, setFormModalPrice] = useState('');
  const [formUnit, setFormUnit] = useState<'₹/Kg' | '₹/Quintal'>('₹/Kg');
  const [formDate, setFormDate] = useState(getTodayIso());
  const [formRemarks, setFormRemarks] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);
  const [duplicateConflict, setDuplicateConflict] = useState(false);

  // Manage Prices Filter & Edit/Delete state
  const [manageSearch, setManageSearch] = useState('');
  const [editingRow, setEditingRow] = useState<MarketPrice | null>(null);
  const [editMin, setEditMin] = useState('');
  const [editMax, setEditMax] = useState('');
  const [editModal, setEditModal] = useState('');
  const [editUnit, setEditUnit] = useState<'₹/Kg' | '₹/Quintal'>('₹/Kg');
  const [editDate, setEditDate] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [deletingRow, setDeletingRow] = useState<MarketPrice | null>(null);

  // CSV/Excel Upload state
  const [uploadFileName, setUploadFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [previewResult, setPreviewResult] = useState<{
    total: number;
    validCount: number;
    duplicateCount: number;
    invalidCount: number;
    rows: BulkPreviewRow[];
  } | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'overwrite'>('skip');
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    inserted: number;
    updated: number;
    skipped: number;
    failed: number;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, statsRes, pricesRes, histRes, msgRes] = await Promise.all([
        api.getCatalog(),
        api.getAdminStats(),
        api.getPrices({ sortBy: 'updated_at', sortOrder: 'desc' }),
        api.getAdminHistory(),
        api.getAdminMessages(),
      ]);
      setCatalog(catRes);
      setStats(statsRes);
      setPrices(pricesRes.prices);
      setHistory(histRes.history);
      setMessages(msgRes.messages);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : t('errorGeneric'),
      });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Keep form crop & market aligned with selected category/district
  const cropsForCategory = useMemo(() => {
    if (!catalog) return [];
    return catalog.crops.filter((c) => c.category_slug === formCategory);
  }, [catalog, formCategory]);

  useEffect(() => {
    if (cropsForCategory.length > 0) {
      const stillValid = cropsForCategory.some((c) => c.id === formCropId);
      if (!stillValid) {
        setFormCropId(cropsForCategory[0].id);
        setFormUnit(cropsForCategory[0].default_unit);
      }
    }
  }, [cropsForCategory, formCropId]);

  const marketsForDistrict = useMemo(() => {
    if (!catalog) return [];
    return catalog.markets.filter((m) => m.district_slug === formDistrictSlug);
  }, [catalog, formDistrictSlug]);

  useEffect(() => {
    if (marketsForDistrict.length > 0) {
      const stillValid = marketsForDistrict.some((m) => m.id === formMarketId);
      if (!stillValid) {
        setFormMarketId(marketsForDistrict[0].id);
      }
    }
  }, [marketsForDistrict, formMarketId]);

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login', { replace: true });
  };

  const submitSinglePrice = async (overwrite = false) => {
    setBanner(null);
    setDuplicateConflict(false);
    if (!formCropId || !formMarketId || !formMinPrice || !formMaxPrice || !formModalPrice || !formDate) {
      setBanner({ type: 'error', text: t('requiredFieldsError') });
      return;
    }

    const min = Number(formMinPrice);
    const max = Number(formMaxPrice);
    const modal = Number(formModalPrice);
    if (!Number.isFinite(min) || min <= 0 || !Number.isFinite(max) || max < min || !Number.isFinite(modal) || modal < min || modal > max) {
      setBanner({
        type: 'error',
        text: 'Invalid price range: ensure Minimum > 0, Minimum <= Modal <= Maximum.',
      });
      return;
    }

    setSavingPrice(true);
    try {
      const res = await api.createPrice({
        cropId: Number(formCropId),
        marketId: Number(formMarketId),
        minPrice: min,
        maxPrice: max,
        modalPrice: modal,
        unit: formUnit,
        priceDate: formDate,
        remarks: formRemarks.trim(),
        overwrite,
      });
      setBanner({
        type: 'success',
        text: res.action === 'UPDATE' ? 'Existing price record updated.' : 'Market price saved to database.',
      });
      setFormMinPrice('');
      setFormMaxPrice('');
      setFormModalPrice('');
      setFormRemarks('');
      await loadAll();
    } catch (err) {
      const typed = err as Error & { duplicate?: boolean };
      if (typed.duplicate) {
        setDuplicateConflict(true);
      }
      setBanner({ type: 'error', text: typed.message });
    } finally {
      setSavingPrice(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitSinglePrice(false);
  };

  const openEditModal = (row: MarketPrice) => {
    setEditingRow(row);
    setEditMin(String(row.min_price));
    setEditMax(String(row.max_price));
    setEditModal(String(row.modal_price));
    setEditUnit(row.unit);
    setEditDate(row.price_date);
    setEditRemarks(row.remarks || '');
  };

  const handleEditSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setBanner(null);
    try {
      await api.updatePrice(editingRow.id, {
        cropId: editingRow.crop_id,
        marketId: editingRow.market_id,
        minPrice: Number(editMin),
        maxPrice: Number(editMax),
        modalPrice: Number(editModal),
        unit: editUnit,
        priceDate: editDate,
        remarks: editRemarks.trim(),
      });
      setEditingRow(null);
      setBanner({ type: 'success', text: 'Market price updated and logged in history.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : t('errorGeneric') });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRow) return;
    setBanner(null);
    try {
      await api.deletePrice(deletingRow.id);
      setDeletingRow(null);
      setBanner({ type: 'success', text: 'Price record deleted and logged in history.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : t('errorGeneric') });
    }
  };

  const handleDownloadTemplate = async () => {
    setBanner(null);
    try {
      const res = await fetch(apiUrl('/api/admin/template.csv'), {
        credentials: 'include',
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Failed to download template (status ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'farm2price_upload_template.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : t('errorGeneric'),
      });
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBanner(null);
    setImportSummary(null);
    setPreviewResult(null);
    setUploadFileName(file.name);

    try {
      let workbook: XLSX.WorkBook;
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        workbook = XLSX.read(text, { type: 'string', raw: true });
      } else {
        const buffer = await file.arrayBuffer();
        workbook = XLSX.read(buffer, { type: 'array', cellDates: true, codepage: 65001 });
      }
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: '',
        raw: true,
      });

      if (rawObjects.length === 0) {
        setBanner({ type: 'error', text: 'Uploaded file contains no data rows.' });
        return;
      }

      const formatCellValue = (v: unknown): unknown => {
        if (v instanceof Date && !Number.isNaN(v.getTime())) {
          const y = v.getFullYear();
          const m = String(v.getMonth() + 1).padStart(2, '0');
          const d = String(v.getDate()).padStart(2, '0');
          return `${y}-${m}-${d}`;
        }
        return v;
      };

      // Normalize header names so minor casing/space differences still map cleanly
      const normalizedRows = rawObjects.map((obj) => {
        const out: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(obj)) {
          const cleanKey = key.trim().toLowerCase().replace(/[\s/]+/g, '_');
          out[cleanKey] = formatCellValue(val);
        }
        return {
          category: out.category ?? out.crop_category ?? '',
          crop: out.crop ?? out.crop_name ?? '',
          district: out.district ?? '',
          market: out.market ?? out.market_name ?? out.apmc ?? '',
          min_price: out.min_price ?? out.minimum_price ?? out.min ?? '',
          max_price: out.max_price ?? out.maximum_price ?? out.max ?? '',
          modal_price: out.modal_price ?? out.modal ?? '',
          unit: out.unit ?? out.price_unit ?? '',
          price_date: out.price_date ?? out.date ?? '',
          remarks: out.remarks ?? out.notes ?? '',
        };
      });

      setParsedRows(normalizedRows);
      const preview = await api.bulkPreview(normalizedRows);
      setPreviewResult(preview);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to parse uploaded file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleCommitBulkImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setBanner(null);
    try {
      const res = await api.bulkImport(parsedRows, duplicateMode);
      setImportSummary({
        inserted: res.inserted,
        updated: res.updated,
        skipped: res.skipped,
        failed: res.failed,
      });
      setBanner({
        type: 'success',
        text: `Import complete: ${res.inserted} inserted, ${res.updated} updated, ${res.skipped} skipped, ${res.failed} failed.`,
      });
      setPreviewResult(null);
      setParsedRows([]);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : t('errorGeneric') });
    } finally {
      setImporting(false);
    }
  };

  const filteredManagePrices = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    if (!q) return prices;
    return prices.filter(
      (p) =>
        p.crop_name_en.toLowerCase().includes(q) ||
        p.crop_name_kn.toLowerCase().includes(q) ||
        p.district_name_en.toLowerCase().includes(q) ||
        p.market_name_en.toLowerCase().includes(q) ||
        p.price_date.includes(q)
    );
  }, [prices, manageSearch]);

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: t('adminOverview'), icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'add', label: t('adminAddPrice'), icon: <PlusCircle className="h-4 w-4" /> },
    { id: 'upload', label: t('adminUploadData'), icon: <UploadCloud className="h-4 w-4" /> },
    { id: 'manage', label: t('adminManagePrices'), icon: <Database className="h-4 w-4" /> },
    { id: 'history', label: t('adminHistory'), icon: <History className="h-4 w-4" /> },
    { id: 'messages', label: t('adminMessages'), icon: <Mail className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Admin Header */}
      <div className="flex flex-col gap-4 rounded-3xl bg-[#12372A] p-6 text-white shadow-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1F5642] text-[#F4C430]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">{t('navAdminDashboard')}</h1>
            <p className="text-xs sm:text-sm text-[#C7DACD]">
              {admin?.email} • Farm2Price APMC Administration
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-red-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>{t('navLogoutAdmin')}</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setBanner(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#2E7D32] text-white shadow-sm'
                : 'bg-white border border-[#DCE5D8] text-[#12372A] hover:bg-[#F1F6EF]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          className={`mt-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            banner.type === 'success'
              ? 'bg-[#E8F5E9] border-[#A5D6A7] text-[#1B5E20]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tab Content */}
      <div className="mt-6">
        {loading && !catalog ? (
          <div className="rounded-3xl bg-white border border-[#E1E8DD] p-12 text-center text-sm font-semibold text-[#436850]">
            {t('loading')}
          </div>
        ) : null}

        {/* 1. OVERVIEW */}
        {activeTab === 'overview' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label={t('adminTotalRecords')} value={String(stats.totalPrices)} />
              <StatCard label={t('adminTodayRecords')} value={String(stats.todayPrices)} />
              <StatCard label={t('adminCropsCovered')} value={`${stats.cropsCovered} / 26`} />
              <StatCard
                label={t('adminLatestUpdate')}
                value={stats.lastUpdated ? formatDateTimeDisplay(stats.lastUpdated) : t('adminNoDataYet')}
                small
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className="rounded-2xl bg-white border border-[#DCE5D8] p-5 text-left hover:border-[#2E7D32] hover:shadow-md transition cursor-pointer"
              >
                <PlusCircle className="h-6 w-6 text-[#2E7D32]" />
                <h3 className="mt-3 text-base font-extrabold text-[#12372A]">
                  {t('adminAddPrice')}
                </h3>
                <p className="mt-1 text-xs text-[#436850]">
                  Enter verified prices for any of the 26 crops across the 5 APMC markets.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="rounded-2xl bg-white border border-[#DCE5D8] p-5 text-left hover:border-[#2E7D32] hover:shadow-md transition cursor-pointer"
              >
                <FileSpreadsheet className="h-6 w-6 text-[#2E7D32]" />
                <h3 className="mt-3 text-base font-extrabold text-[#12372A]">
                  {t('adminUploadData')}
                </h3>
                <p className="mt-1 text-xs text-[#436850]">
                  Bulk import CSV or Excel price sheets with full validation and preview.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className="rounded-2xl bg-white border border-[#DCE5D8] p-5 text-left hover:border-[#2E7D32] hover:shadow-md transition cursor-pointer"
              >
                <Database className="h-6 w-6 text-[#2E7D32]" />
                <h3 className="mt-3 text-base font-extrabold text-[#12372A]">
                  {t('adminManagePrices')}
                </h3>
                <p className="mt-1 text-xs text-[#436850]">
                  Edit or delete published market prices with automatic audit logging.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* 2. ADD MARKET PRICE */}
        {activeTab === 'add' && catalog && (
          <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 sm:p-8 shadow-sm max-w-3xl">
            <h2 className="text-xl font-extrabold text-[#12372A]">{t('adminAddPrice')}</h2>
            <p className="mt-1 text-xs text-[#436850]">
              Only predefined crops and the five selected Karnataka APMC markets are permitted.
            </p>

            <form onSubmit={handleAddSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('filterCategory')}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-semibold text-[#12372A]"
                  >
                    {catalog.categories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {pickName(cat.name_en, cat.name_kn)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colCrop')}
                  </label>
                  <select
                    value={formCropId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setFormCropId(id);
                      const matched = cropsForCategory.find((c) => c.id === id);
                      if (matched) setFormUnit(matched.default_unit);
                    }}
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-semibold text-[#12372A]"
                  >
                    {cropsForCategory.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickName(c.name_en, c.name_kn)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colDistrict')}
                  </label>
                  <select
                    value={formDistrictSlug}
                    onChange={(e) => setFormDistrictSlug(e.target.value)}
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-semibold text-[#12372A]"
                  >
                    {catalog.districts.map((d) => (
                      <option key={d.slug} value={d.slug}>
                        {pickName(d.name_en, d.name_kn)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colMarket')}
                  </label>
                  <select
                    value={formMarketId}
                    onChange={(e) => setFormMarketId(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-semibold text-[#12372A]"
                  >
                    {marketsForDistrict.map((m) => (
                      <option key={m.id} value={m.id}>
                        {pickName(m.name_en, m.name_kn)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colMinPrice')} (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formMinPrice}
                    onChange={(e) => setFormMinPrice(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#12372A]"
                  />
                  {Number(formMinPrice) > 0 && (
                    <div className="mt-1 text-[11px] font-medium text-[#436850]">
                      {(() => {
                        const d = getDualUnitPrices(Number(formMinPrice), formUnit);
                        return `${formatQuintal(d.perQuintal)} • ${formatKg(d.perKg)}`;
                      })()}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colMaxPrice')} (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formMaxPrice}
                    onChange={(e) => setFormMaxPrice(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#12372A]"
                  />
                  {Number(formMaxPrice) > 0 && (
                    <div className="mt-1 text-[11px] font-medium text-[#436850]">
                      {(() => {
                        const d = getDualUnitPrices(Number(formMaxPrice), formUnit);
                        return `${formatQuintal(d.perQuintal)} • ${formatKg(d.perKg)}`;
                      })()}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colModalPrice')} (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formModalPrice}
                    onChange={(e) => setFormModalPrice(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#12372A]"
                  />
                  {Number(formModalPrice) > 0 && (
                    <div className="mt-1 text-[11px] font-medium text-[#2E7D32]">
                      {(() => {
                        const d = getDualUnitPrices(Number(formModalPrice), formUnit);
                        return `${formatQuintal(d.perQuintal)} • ${formatKg(d.perKg)}`;
                      })()}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colUnit')}
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value as '₹/Kg' | '₹/Quintal')}
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-semibold text-[#12372A]"
                  >
                    <option value="₹/Kg">₹/Kg</option>
                    <option value="₹/Quintal">₹/Quintal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12372A] mb-1">
                    {t('colPriceDate')}
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#12372A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#12372A] mb-1">
                  {t('colRemarks')}
                </label>
                <input
                  type="text"
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  placeholder="Optional variety or quality notes"
                  className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm text-[#12372A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingPrice}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2E7D32] hover:bg-[#236327] px-6 py-3 text-sm font-bold text-white shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{savingPrice ? t('loading') : t('savePriceBtn')}</span>
                </button>

                {duplicateConflict && (
                  <button
                    type="button"
                    onClick={() => void submitSinglePrice(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition cursor-pointer"
                  >
                    <span>Overwrite Existing Record</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* 3. UPLOAD CSV / EXCEL */}
        {activeTab === 'upload' && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-[#12372A]">{t('adminUploadData')}</h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#436850]">
                    Columns: <code>category, crop, district, market, min_price, max_price, modal_price, unit, price_date, remarks</code>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDownloadTemplate()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#12372A] hover:bg-[#1E4D3B] px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#F4C430]" />
                  <span>{t('downloadCsvTemplate')}</span>
                </button>
              </div>

              <div className="mt-6">
                <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#B7CEB2] bg-[#FAF8F2] p-8 text-center hover:border-[#2E7D32] transition cursor-pointer">
                  <UploadCloud className="h-9 w-9 text-[#2E7D32]" />
                  <span className="mt-2 text-sm font-bold text-[#12372A]">
                    {t('uploadFileLabel')}
                  </span>
                  {uploadFileName && (
                    <span className="mt-1 text-xs font-semibold text-[#2E7D32]">
                      Selected: {uploadFileName}
                    </span>
                  )}
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {importSummary && (
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatCard label="Inserted" value={String(importSummary.inserted)} />
                  <StatCard label="Updated" value={String(importSummary.updated)} />
                  <StatCard label="Skipped" value={String(importSummary.skipped)} />
                  <StatCard label="Failed" value={String(importSummary.failed)} />
                </div>
              )}
            </div>

            {/* Preview Table */}
            {previewResult && (
              <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-[#FAF8F2] border border-[#DCE5D8] px-3 py-1.5 text-[#12372A]">
                      Total: {previewResult.total}
                    </span>
                    <span className="rounded-full bg-[#E8F5E9] border border-[#A5D6A7] px-3 py-1.5 text-[#1B5E20]">
                      Valid: {previewResult.validCount}
                    </span>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1.5 text-amber-800">
                      Duplicates: {previewResult.duplicateCount}
                    </span>
                    <span className="rounded-full bg-red-50 border border-red-200 px-3 py-1.5 text-red-700">
                      Invalid: {previewResult.invalidCount}
                    </span>
                  </div>

                  {previewResult.duplicateCount > 0 && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#12372A]">
                      <span>{t('duplicateHandlingLabel')}</span>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="dupMode"
                          checked={duplicateMode === 'skip'}
                          onChange={() => setDuplicateMode('skip')}
                        />
                        <span>{t('duplicateSkip')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="dupMode"
                          checked={duplicateMode === 'overwrite'}
                          onChange={() => setDuplicateMode('overwrite')}
                        />
                        <span>{t('duplicateOverwrite')}</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E1E8DD]">
                  <table className="min-w-full divide-y divide-[#E7EDE4] text-xs">
                    <thead className="bg-[#12372A] text-white">
                      <tr>
                        <th className="px-3 py-2.5 text-left">#</th>
                        <th className="px-3 py-2.5 text-left">Status</th>
                        <th className="px-3 py-2.5 text-left">{t('colCrop')}</th>
                        <th className="px-3 py-2.5 text-left">{t('colDistrict')} / {t('colMarket')}</th>
                        <th className="px-3 py-2.5 text-right">Min / Modal / Max</th>
                        <th className="px-3 py-2.5 text-left">{t('colPriceDate')}</th>
                        <th className="px-3 py-2.5 text-left">Validation Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EA]">
                      {previewResult.rows.map((r) => (
                        <tr
                          key={r.rowNumber}
                          className={
                            r.status === 'invalid'
                              ? 'bg-red-50/70'
                              : r.status === 'duplicate'
                              ? 'bg-amber-50/70'
                              : 'bg-white'
                          }
                        >
                          <td className="px-3 py-2 font-bold">{r.rowNumber}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                r.status === 'valid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : r.status === 'duplicate'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-semibold">
                            {r.normalized?.crop_name_en || String(r.raw.crop || '—')}
                          </td>
                          <td className="px-3 py-2">
                            {r.normalized
                              ? `${r.normalized.district_name_en} – ${r.normalized.market_name_en}`
                              : `${String(r.raw.district || '')} – ${String(r.raw.market || '')}`}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {r.normalized
                              ? `${formatINR(r.normalized.min_price)} / ${formatINR(
                                  r.normalized.modal_price
                                )} / ${formatINR(r.normalized.max_price)} (${r.normalized.unit})`
                              : '—'}
                          </td>
                          <td className="px-3 py-2">
                            {r.normalized?.price_date || String(r.raw.price_date || '—')}
                          </td>
                          <td className="px-3 py-2 text-red-700">
                            {r.errors.length > 0
                              ? r.errors.join(' ')
                              : r.duplicateInDb
                              ? `Matches existing record (${duplicateMode})`
                              : 'Ready to import'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={importing || (previewResult.validCount === 0 && (previewResult.duplicateCount === 0 || duplicateMode === 'skip'))}
                    onClick={() => void handleCommitBulkImport()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2E7D32] hover:bg-[#236327] px-6 py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{importing ? t('loading') : t('commitValidBtn')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. MANAGE PRICES (EDIT & DELETE) */}
        {activeTab === 'manage' && (
          <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 shadow-sm space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-extrabold text-[#12372A]">
                {t('adminManagePrices')} ({filteredManagePrices.length})
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B8572]" />
                <input
                  type="text"
                  value={manageSearch}
                  onChange={(e) => setManageSearch(e.target.value)}
                  placeholder="Filter by crop, market, date..."
                  className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] py-2 pl-9 pr-3 text-sm text-[#12372A]"
                />
              </div>
            </div>

            {filteredManagePrices.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#D4DFD0] p-10 text-center text-sm font-semibold text-[#55705D]">
                {t('priceNotAvailable')}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#E1E8DD]">
                  <table className="min-w-full divide-y divide-[#E7EDE4] text-sm">
                    <thead className="bg-[#12372A] text-white">
                      <tr>
                        <th className="px-4 py-3 text-left">{t('colCrop')}</th>
                        <th className="px-4 py-3 text-left">{t('colDistrict')} / {t('colMarket')}</th>
                        <th className="px-4 py-3 text-right">{t('colMinPrice')}</th>
                        <th className="px-4 py-3 text-right">{t('colModalPrice')}</th>
                        <th className="px-4 py-3 text-right">{t('colMaxPrice')}</th>
                        <th className="px-4 py-3 text-center">{t('colUnit')}</th>
                        <th className="px-4 py-3 text-left">{t('colPriceDate')}</th>
                        <th className="px-4 py-3 text-right">{t('colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EA]">
                      {filteredManagePrices.map((row) => {
                        const minD = getDualUnitPrices(row.min_price, row.unit);
                        const modD = getDualUnitPrices(row.modal_price, row.unit);
                        const maxD = getDualUnitPrices(row.max_price, row.unit);
                        return (
                          <tr key={row.id} className="hover:bg-[#FAF8F2]">
                            <td className="px-4 py-3 font-bold text-[#12372A]">
                              {pickName(row.crop_name_en, row.crop_name_kn)}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#436850]">
                              <strong className="text-[#12372A]">
                                {pickName(row.district_name_en, row.district_name_kn)}
                              </strong>
                              <div>{pickName(row.market_name_en, row.market_name_kn)}</div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-semibold text-[#12372A]">{formatQuintal(minD.perQuintal)}</div>
                              <div className="text-xs text-[#55705D]">{formatKg(minD.perKg)}</div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-extrabold text-[#2E7D32]">{formatQuintal(modD.perQuintal)}</div>
                              <div className="text-xs font-semibold text-[#3B6B42]">{formatKg(modD.perKg)}</div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-semibold text-[#12372A]">{formatQuintal(maxD.perQuintal)}</div>
                              <div className="text-xs text-[#55705D]">{formatKg(maxD.perKg)}</div>
                            </td>
                            <td className="px-4 py-3 text-center text-xs font-semibold">{row.unit}</td>
                            <td className="px-4 py-3 text-xs font-semibold">
                              {formatDateDisplay(row.price_date)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(row)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#EBF5EC] hover:bg-[#2E7D32] hover:text-white px-2.5 py-1.5 text-xs font-bold text-[#2E7D32] transition cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>{t('editBtn')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingRow(row)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 hover:bg-red-600 hover:text-white px-2.5 py-1.5 text-xs font-bold text-red-700 transition cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>{t('deleteBtn')}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="space-y-3 md:hidden">
                  {filteredManagePrices.map((row) => {
                    const minD = getDualUnitPrices(row.min_price, row.unit);
                    const modD = getDualUnitPrices(row.modal_price, row.unit);
                    const maxD = getDualUnitPrices(row.max_price, row.unit);
                    return (
                      <div
                        key={row.id}
                        className="rounded-2xl border border-[#E1E8DD] bg-[#FAF8F2] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-extrabold text-[#12372A]">
                              {pickName(row.crop_name_en, row.crop_name_kn)}
                            </h3>
                            <p className="text-xs text-[#436850]">
                              {pickName(row.market_name_en, row.market_name_kn)},{' '}
                              {pickName(row.district_name_en, row.district_name_kn)}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#55705D]">
                            {formatDateDisplay(row.price_date)}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-white p-2.5 text-center border border-[#E7EDE4]">
                          <div>
                            <div className="text-[10px] font-semibold text-[#55705D]">{t('colMinPrice')}</div>
                            <div className="text-xs font-bold text-[#12372A]">{formatQuintal(minD.perQuintal)}</div>
                            <div className="text-[10px] text-[#55705D]">{formatKg(minD.perKg)}</div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold text-[#55705D]">{t('colModalPrice')}</div>
                            <div className="text-xs font-extrabold text-[#2E7D32]">{formatQuintal(modD.perQuintal)}</div>
                            <div className="text-[10px] font-semibold text-[#3B6B42]">{formatKg(modD.perKg)}</div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold text-[#55705D]">{t('colMaxPrice')}</div>
                            <div className="text-xs font-bold text-[#12372A]">{formatQuintal(maxD.perQuintal)}</div>
                            <div className="text-[10px] text-[#55705D]">{formatKg(maxD.perKg)}</div>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EBF5EC] px-3 py-1.5 text-xs font-bold text-[#2E7D32] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{t('editBtn')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRow(row)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{t('deleteBtn')}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* 5. PRICE UPDATE HISTORY */}
        {activeTab === 'history' && (
          <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 shadow-sm space-y-4">
            <h2 className="text-xl font-extrabold text-[#12372A]">{t('adminHistory')}</h2>
            {history.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#D4DFD0] p-10 text-center text-sm font-semibold text-[#55705D]">
                No update history recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#E1E8DD]">
                <table className="min-w-full divide-y divide-[#E7EDE4] text-xs">
                  <thead className="bg-[#12372A] text-white">
                    <tr>
                      <th className="px-3 py-3 text-left">Timestamp</th>
                      <th className="px-3 py-3 text-left">Action</th>
                      <th className="px-3 py-3 text-left">{t('colCrop')}</th>
                      <th className="px-3 py-3 text-left">{t('colMarket')}</th>
                      <th className="px-3 py-3 text-left">{t('colPriceDate')}</th>
                      <th className="px-3 py-3 text-left">Previous Value</th>
                      <th className="px-3 py-3 text-left">New Value</th>
                      <th className="px-3 py-3 text-left">Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EA]">
                    {history.map((h) => (
                      <tr key={h.id} className="hover:bg-[#FAF8F2]">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {formatDateTimeDisplay(h.created_at)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              h.action === 'DELETE'
                                ? 'bg-red-100 text-red-800'
                                : h.action === 'UPDATE'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {h.action}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-bold">
                          {pickName(h.crop_name_en, h.crop_name_kn)}
                        </td>
                        <td className="px-3 py-2.5">
                          {pickName(h.district_name_en, h.district_name_kn)} –{' '}
                          {pickName(h.market_name_en, h.market_name_kn)}
                        </td>
                        <td className="px-3 py-2.5">{formatDateDisplay(h.price_date)}</td>
                        <td className="px-3 py-2.5">{summarizeSnapshot(h.previous_value)}</td>
                        <td className="px-3 py-2.5 font-semibold">
                          {summarizeSnapshot(h.new_value)}
                        </td>
                        <td className="px-3 py-2.5">{h.admin_email}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 6. CONTACT MESSAGES */}
        {activeTab === 'messages' && (
          <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 shadow-sm space-y-4">
            <h2 className="text-xl font-extrabold text-[#12372A]">
              {t('adminMessages')} ({messages.length})
            </h2>
            {messages.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#D4DFD0] p-10 text-center text-sm font-semibold text-[#55705D]">
                No contact inquiries yet.
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-2xl border border-[#E1E8DD] bg-[#FAF8F2] p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#12372A]">{msg.subject}</span>
                      <span className="text-xs text-[#55705D]">
                        {formatDateTimeDisplay(msg.created_at)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#2E7D32]">
                      {msg.name} ({msg.email})
                    </div>
                    <p className="text-sm text-[#35523A]">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#12372A]">
                {t('editBtn')} — {pickName(editingRow.crop_name_en, editingRow.crop_name_kn)} (
                {pickName(editingRow.market_name_en, editingRow.market_name_kn)})
              </h3>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="p-1 text-[#436850] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t('colMinPrice')}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editMin}
                    onChange={(e) => setEditMin(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('colModalPrice')}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editModal}
                    onChange={(e) => setEditModal(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('colMaxPrice')}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editMax}
                    onChange={(e) => setEditMax(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t('colUnit')}</label>
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value as '₹/Kg' | '₹/Quintal')}
                    className="w-full rounded-xl border border-[#D4DFD0] px-3 py-2 text-sm"
                  >
                    <option value="₹/Kg">₹/Kg</option>
                    <option value="₹/Quintal">₹/Quintal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t('colPriceDate')}</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#D4DFD0] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">{t('colRemarks')}</label>
                <input
                  type="text"
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  className="w-full rounded-xl border border-[#D4DFD0] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="rounded-xl border border-[#D4DFD0] px-4 py-2 text-sm font-bold text-[#12372A] cursor-pointer"
                >
                  {t('cancelBtn')}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2E7D32] hover:bg-[#236327] px-5 py-2 text-sm font-bold text-white cursor-pointer"
                >
                  {t('updatePriceBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h3 className="text-lg font-extrabold">{t('confirmDeleteTitle')}</h3>
            </div>
            <p className="text-sm text-[#436850] leading-relaxed">{t('confirmDeleteMessage')}</p>
            <div className="rounded-xl bg-[#FAF8F2] border border-[#E1E8DD] p-3 text-xs font-semibold text-[#12372A]">
              {deletingRow.crop_name_en} • {deletingRow.district_name_en} ({deletingRow.market_name_en}) •{' '}
              {formatDateDisplay(deletingRow.price_date)} • Modal: {formatINR(deletingRow.modal_price)}{' '}
              {deletingRow.unit}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingRow(null)}
                className="rounded-xl border border-[#D4DFD0] px-4 py-2 text-sm font-bold text-[#12372A] cursor-pointer"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-red-600 hover:bg-red-700 px-5 py-2 text-sm font-bold text-white cursor-pointer"
              >
                {t('deleteBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, small = false }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-2xl bg-white border border-[#DCE5D8] p-5 shadow-xs">
      <div className="text-xs font-bold uppercase tracking-wider text-[#436850]">{label}</div>
      <div className={`mt-2 font-extrabold text-[#12372A] ${small ? 'text-base' : 'text-2xl'}`}>
        {value}
      </div>
    </div>
  );
}

function summarizeSnapshot(jsonStr: string | null): string {
  if (!jsonStr) return '—';
  try {
    const obj = JSON.parse(jsonStr);
    const unit = (obj.unit === '₹/Quintal' ? '₹/Quintal' : '₹/Kg') as '₹/Kg' | '₹/Quintal';
    const minD = getDualUnitPrices(Number(obj.min_price), unit);
    const modD = getDualUnitPrices(Number(obj.modal_price), unit);
    const maxD = getDualUnitPrices(Number(obj.max_price), unit);
    return `Min ${formatQuintal(minD.perQuintal)} (${formatKg(minD.perKg)}) | Modal ${formatQuintal(modD.perQuintal)} (${formatKg(modD.perKg)}) | Max ${formatQuintal(maxD.perQuintal)} (${formatKg(maxD.perKg)})`;
  } catch {
    return jsonStr;
  }
}
