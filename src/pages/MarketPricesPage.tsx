import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  Calendar,
  Filter,
  RotateCcw,
  Search,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  formatDateDisplay,
  formatDateTimeDisplay,
  formatKg,
  formatQuintal,
  getDualUnitPrices,
  isTodayIso,
} from '../lib/format';
import { useLanguage } from '../context/LanguageContext';
import type { CatalogData, MarketPrice } from '../types';

export function MarketPricesPage() {
  const { t, pickName } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [meta, setMeta] = useState<{
    totalRecords: number;
    latestPriceDate: string | null;
    lastUpdatedAt: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [district, setDistrict] = useState(searchParams.get('district') || 'all');
  const [market, setMarket] = useState(searchParams.get('market') || 'all');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [crop, setCrop] = useState(searchParams.get('crop') || 'all');
  const [date, setDate] = useState(searchParams.get('date') || '');
  const [sort, setSort] = useState('price_date:desc');

  // Sync URL query params if user clicks category links in Navbar/Footer
  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setDistrict(searchParams.get('district') || 'all');
    setMarket(searchParams.get('market') || 'all');
    setCategory(searchParams.get('category') || 'all');
    setCrop(searchParams.get('crop') || 'all');
    setDate(searchParams.get('date') || '');
  }, [searchParams]);

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const [sortBy, sortOrder] = sort.split(':');
    api
      .getPrices({
        district: district !== 'all' ? district : '',
        market: market !== 'all' ? market : '',
        category: category !== 'all' ? category : '',
        crop: crop !== 'all' ? crop : '',
        search: search.trim(),
        date,
        sortBy,
        sortOrder,
      })
      .then((res) => {
        if (!active) return;
        setPrices(res.prices);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t('errorGeneric'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [district, market, category, crop, search, date, sort, t]);

  const availableMarkets = useMemo(() => {
    if (!catalog) return [];
    if (district === 'all') return catalog.markets;
    return catalog.markets.filter((m) => m.district_slug === district);
  }, [catalog, district]);

  const availableCrops = useMemo(() => {
    if (!catalog) return [];
    if (category === 'all') return catalog.crops;
    return catalog.crops.filter((c) => c.category_slug === category);
  }, [catalog, category]);

  const handleClearFilters = () => {
    setSearch('');
    setDistrict('all');
    setMarket('all');
    setCategory('all');
    setCrop('all');
    setDate('');
    setSort('price_date:desc');
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#12372A]">
            {t('marketPricesTitle')}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#436850]">{t('marketPricesSubtitle')}</p>
        </div>

        {meta && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#DCE5D8] px-3 py-1.5 font-semibold text-[#12372A]">
              <Calendar className="h-3.5 w-3.5 text-[#2E7D32]" />
              {t('latestAvailableDate')}:{' '}
              <strong>
                {meta.latestPriceDate ? formatDateDisplay(meta.latestPriceDate) : t('priceNotAvailable')}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Filters Panel */}
      <div className="mt-6 rounded-3xl bg-white border border-[#E1E8DD] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#12372A]">
            <Filter className="h-4 w-4 text-[#2E7D32]" />
            <span>{t('navMarketPrices')}</span>
          </div>
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF8F2] hover:bg-[#EDF3EA] border border-[#DCE5D8] px-3 py-1.5 text-xs font-semibold text-[#12372A] transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('clearFilters')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Search */}
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('searchButton')}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B8572]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] py-2.5 pl-9 pr-3 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* District */}
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('filterDistrict')}
            </label>
            <select
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setMarket('all');
              }}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-medium text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            >
              <option value="all">{t('allDistricts')}</option>
              {catalog?.districts.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {pickName(d.name_en, d.name_kn)}
                </option>
              ))}
            </select>
          </div>

          {/* Market */}
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('filterMarket')}
            </label>
            <select
              value={market}
              onChange={(e) => setMarket(e.target.value)}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-medium text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            >
              <option value="all">{t('allMarkets')}</option>
              {availableMarkets.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {pickName(m.name_en, m.name_kn)}
                </option>
              ))}
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('filterCategory')}
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setCrop('all');
              }}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-medium text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            >
              <option value="all">{t('allCategories')}</option>
              {catalog?.categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {pickName(cat.name_en, cat.name_kn)}
                </option>
              ))}
            </select>
          </div>

          {/* Crop */}
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('filterCrop')}
            </label>
            <select
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2.5 text-sm font-medium text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            >
              <option value="all">{t('allCrops')}</option>
              {availableCrops.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {pickName(c.name_en, c.name_kn)}
                </option>
              ))}
            </select>
          </div>

          {/* Date */}
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('filterDate')}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3 py-2 text-sm text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Sort */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('sortBy')}
            </label>
            <div className="relative">
              <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B8572]" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] py-2.5 pl-9 pr-3 text-sm font-medium text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
              >
                <option value="price_date:desc">{t('sortNewest')}</option>
                <option value="modal_price:desc">{t('sortPriceHigh')}</option>
                <option value="modal_price:asc">{t('sortPriceLow')}</option>
                <option value="crop:asc">{t('sortCropAZ')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Predefined Crop Quick Pills */}
        {availableCrops.length > 0 && (
          <div className="mt-4 pt-4 border-t border-[#EDF2EA]">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCrop('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  crop === 'all'
                    ? 'bg-[#12372A] text-white'
                    : 'bg-[#FAF8F2] text-[#35523A] border border-[#DCE5D8] hover:bg-[#EDF3EA]'
                }`}
              >
                {t('allCrops')} ({availableCrops.length})
              </button>
              {availableCrops.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setCrop(c.slug)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    crop === c.slug
                      ? 'bg-[#2E7D32] text-white'
                      : 'bg-[#FAF8F2] text-[#35523A] border border-[#DCE5D8] hover:bg-[#EDF3EA]'
                  }`}
                >
                  {pickName(c.name_en, c.name_kn)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Results Area */}
      <div className="mt-6">
        {loading ? (
          <div className="rounded-3xl bg-white border border-[#E1E8DD] p-12 text-center text-sm font-semibold text-[#436850]">
            {t('loading')}
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-red-50 border border-red-200 p-8 text-center text-sm font-semibold text-red-700">
            {error}
          </div>
        ) : prices.length === 0 ? (
          <div
            data-testid="empty-price-state"
            className="rounded-3xl bg-white border border-[#E1E8DD] p-10 sm:p-14 text-center shadow-xs"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF8E1] text-[#B28900]">
              <AlertCircle className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-[#12372A]">
              {t('noRecordsFoundTitle')}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#436850] leading-relaxed">
              {t('noRecordsFoundDesc')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {prices.map((row) => {
              const minDual = getDualUnitPrices(row.min_price, row.unit);
              const maxDual = getDualUnitPrices(row.max_price, row.unit);
              const modalDual = getDualUnitPrices(row.modal_price, row.unit);

              return (
                <article
                  key={row.id}
                  data-testid="market-price-card"
                  className="rounded-2xl bg-white border border-[#E1E8DD] p-5 sm:p-6 shadow-xs hover:shadow-md hover:border-[#C5D8BE] transition"
                >
                  {/* Top Row: Crop + Variety/Remarks & Location + Badges */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#12372A]">
                        {pickName(row.crop_name_en, row.crop_name_kn)}
                        {row.remarks ? (
                          <span className="font-semibold text-[#436850]"> • {row.remarks}</span>
                        ) : null}
                      </h2>
                      <p className="mt-0.5 text-sm text-[#436850]">
                        {pickName(row.market_name_en, row.market_name_kn)},{' '}
                        {pickName(row.district_name_en, row.district_name_kn)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FAF8F2] border border-[#DCE5D8] px-3 py-1 text-xs font-bold text-[#35523A]">
                        {pickName(row.category_name_en, row.category_name_kn)}
                      </span>
                      {isTodayIso(row.price_date) && (
                        <span className="rounded-full bg-[#E8F5E9] border border-[#A5D6A7] px-3 py-1 text-xs font-bold text-[#1B5E20]">
                          {t('todayBadge')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3-Column Price Grid: Minimum | Maximum | Modal (Quintal + Kg) */}
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-b border-[#EDF2EA] py-4">
                    <div>
                      <div className="text-xs font-semibold text-[#55705D]">{t('colMinPrice')}</div>
                      <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#12372A]">
                        {formatQuintal(minDual.perQuintal)}
                      </div>
                      <div className="text-xs sm:text-sm font-medium text-[#55705D]">
                        {formatKg(minDual.perKg)}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-[#55705D]">{t('colMaxPrice')}</div>
                      <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#12372A]">
                        {formatQuintal(maxDual.perQuintal)}
                      </div>
                      <div className="text-xs sm:text-sm font-medium text-[#55705D]">
                        {formatKg(maxDual.perKg)}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-[#55705D]">{t('colModalPrice')}</div>
                      <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#2E7D32]">
                        {formatQuintal(modalDual.perQuintal)}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[#3B6B42]">
                        {formatKg(modalDual.perKg)}
                      </div>
                    </div>
                  </div>

                  {/* Footer Row: Date, Last Updated, Compare Action */}
                  <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[#55705D]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-[#12372A]">
                        {formatDateDisplay(row.price_date)}
                      </span>
                      <span>•</span>
                      <span>
                        {t('colLastUpdated')}: {formatDateTimeDisplay(row.updated_at)}
                      </span>
                    </div>

                    <Link
                      to={`/compare?crop=${row.crop_slug}&date=${row.price_date}`}
                      className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-[#EBF5EC] hover:bg-[#2E7D32] hover:text-white px-3.5 py-1.5 text-xs font-bold text-[#2E7D32] transition"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>{t('compareBtn')}</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
