import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '../lib/api';
import {
  formatDateDisplay,
  formatDateTimeDisplay,
  formatKg,
  formatQuintal,
  getDualUnitPrices,
} from '../lib/format';
import { useLanguage } from '../context/LanguageContext';
import type { CatalogData, ComparisonResponse } from '../types';

export function PriceComparisonPage() {
  const { t, pickName } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [selectedCrop, setSelectedCrop] = useState(searchParams.get('crop') || 'tomato');
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || '');
  const [data, setData] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedCrop(searchParams.get('crop') || 'tomato');
    setSelectedDate(searchParams.get('date') || '');
  }, [searchParams]);

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedCrop) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .comparePrices(selectedCrop, selectedDate)
      .then((res) => {
        if (!active) return;
        setData(res);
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
  }, [selectedCrop, selectedDate, t]);

  const reportingMarkets = useMemo(() => {
    if (!data) return [];
    return data.comparison.filter((item) => item.record !== null);
  }, [data]);

  const summary = useMemo(() => {
    if (reportingMarkets.length < 2) return null;
    const sorted = [...reportingMarkets].sort((a, b) => {
      const aQ = getDualUnitPrices(a.record!.modal_price, a.record!.unit).perQuintal;
      const bQ = getDualUnitPrices(b.record!.modal_price, b.record!.unit).perQuintal;
      return aQ - bQ;
    });
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];
    const lowestQuintal = getDualUnitPrices(lowest.record!.modal_price, lowest.record!.unit).perQuintal;
    const highestQuintal = getDualUnitPrices(highest.record!.modal_price, highest.record!.unit).perQuintal;
    return {
      lowest,
      highest,
      spreadQuintal: Math.round((highestQuintal - lowestQuintal) * 100) / 100,
    };
  }, [reportingMarkets]);

  const barChartData = useMemo(() => {
    return reportingMarkets.map((m) => {
      const minD = getDualUnitPrices(m.record!.min_price, m.record!.unit);
      const modalD = getDualUnitPrices(m.record!.modal_price, m.record!.unit);
      const maxD = getDualUnitPrices(m.record!.max_price, m.record!.unit);
      return {
        name: pickName(m.district_name_en, m.district_name_kn),
        min: minD.perQuintal,
        modal: modalD.perQuintal,
        max: maxD.perQuintal,
      };
    });
  }, [reportingMarkets, pickName]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#12372A]">{t('compareTitle')}</h1>
        <p className="mt-1.5 text-sm sm:text-base text-[#436850]">{t('compareSubtitle')}</p>
      </div>

      {/* Selector Bar */}
      <div className="mt-6 rounded-3xl bg-white border border-[#E1E8DD] p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('selectCropToCompare')}
            </label>
            <select
              value={selectedCrop}
              onChange={(e) => {
                setSelectedCrop(e.target.value);
                setSelectedDate('');
                setSearchParams({ crop: e.target.value });
              }}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3.5 py-2.5 text-sm font-bold text-[#12372A] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            >
              {catalog?.crops.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {pickName(c.name_en, c.name_kn)} ({pickName(c.category_name_en, c.category_name_kn)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#436850] mb-1">
              {t('selectDateToCompare')}
            </label>
            <select
              value={selectedDate || data?.selectedDate || ''}
              disabled={!data || data.availableDates.length === 0}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSearchParams({ crop: selectedCrop, date: e.target.value });
              }}
              className="w-full rounded-xl border border-[#D4DFD0] bg-[#FAF8F2] px-3.5 py-2.5 text-sm font-semibold text-[#12372A] disabled:opacity-60 focus:border-[#2E7D32] focus:bg-white focus:outline-none"
            >
              {data && data.availableDates.length > 0 ? (
                data.availableDates.map((d) => (
                  <option key={d} value={d}>
                    {formatDateDisplay(d)}
                  </option>
                ))
              ) : (
                <option value="">{t('priceNotAvailable')}</option>
              )}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 rounded-3xl bg-white border border-[#E1E8DD] p-12 text-center text-sm font-semibold text-[#436850]">
          {t('loading')}
        </div>
      ) : error ? (
        <div className="mt-6 rounded-3xl bg-red-50 border border-red-200 p-8 text-center text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : data ? (
        <div className="mt-6 space-y-6">
          {/* 5-Market Comparison Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {data.comparison.map((mkt) => (
              <div
                key={mkt.market_slug}
                className={`rounded-2xl border p-4 shadow-xs ${
                  mkt.record
                    ? 'bg-white border-[#CFE0C8]'
                    : 'bg-[#FAF8F2] border-[#E4E9E0]'
                }`}
              >
                <div className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">
                  {pickName(mkt.district_name_en, mkt.district_name_kn)}
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-[#12372A]">
                  {pickName(mkt.market_name_en, mkt.market_name_kn)}
                </div>

                {mkt.record ? (
                  (() => {
                    const modalDual = getDualUnitPrices(mkt.record.modal_price, mkt.record.unit);
                    const minDual = getDualUnitPrices(mkt.record.min_price, mkt.record.unit);
                    const maxDual = getDualUnitPrices(mkt.record.max_price, mkt.record.unit);
                    return (
                      <div className="mt-4 space-y-2">
                        <div className="text-lg font-extrabold text-[#1E6B24]">
                          {formatQuintal(modalDual.perQuintal)}
                        </div>
                        <div className="text-xs font-semibold text-[#3B6B42]">
                          {formatKg(modalDual.perKg)}
                        </div>
                        <div className="space-y-1 text-[11px] text-[#436850] pt-2 border-t border-[#EDF2EA]">
                          <div>
                            {t('colMinPrice')}: {formatQuintal(minDual.perQuintal)} ({formatKg(minDual.perKg)})
                          </div>
                          <div>
                            {t('colMaxPrice')}: {formatQuintal(maxDual.perQuintal)} ({formatKg(maxDual.perKg)})
                          </div>
                        </div>
                        <div className="text-[11px] text-[#6B8572]">
                          {formatDateDisplay(mkt.record.price_date)} •{' '}
                          {formatDateTimeDisplay(mkt.record.updated_at)}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="mt-5 rounded-xl bg-white/80 border border-dashed border-[#D4DFD0] px-3 py-4 text-center text-xs font-bold text-[#6B8572]">
                    {t('priceNotAvailable')}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Comparison Summary & Charts — ONLY when >= 2 real market records exist */}
          {summary ? (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl bg-white border border-[#DCE5D8] p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#2E7D32] uppercase">
                    <TrendingUp className="h-4 w-4" />
                    <span>{t('highestModalMarket')}</span>
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#12372A]">
                    {formatQuintal(getDualUnitPrices(summary.highest.record!.modal_price, summary.highest.record!.unit).perQuintal)}
                  </div>
                  <div className="text-xs font-semibold text-[#3B6B42]">
                    {formatKg(getDualUnitPrices(summary.highest.record!.modal_price, summary.highest.record!.unit).perKg)}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-[#436850]">
                    {pickName(summary.highest.district_name_en, summary.highest.district_name_kn)} –{' '}
                    {pickName(summary.highest.market_name_en, summary.highest.market_name_kn)}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#DCE5D8] p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#12372A] uppercase">
                    <TrendingDown className="h-4 w-4 text-[#2E7D32]" />
                    <span>{t('lowestModalMarket')}</span>
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#12372A]">
                    {formatQuintal(getDualUnitPrices(summary.lowest.record!.modal_price, summary.lowest.record!.unit).perQuintal)}
                  </div>
                  <div className="text-xs font-semibold text-[#3B6B42]">
                    {formatKg(getDualUnitPrices(summary.lowest.record!.modal_price, summary.lowest.record!.unit).perKg)}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-[#436850]">
                    {pickName(summary.lowest.district_name_en, summary.lowest.district_name_kn)} –{' '}
                    {pickName(summary.lowest.market_name_en, summary.lowest.market_name_kn)}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#12372A] text-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F4C430] uppercase">
                    <BarChart3 className="h-4 w-4" />
                    <span>{t('priceSpread')}</span>
                  </div>
                  <div className="mt-2 text-2xl font-extrabold">
                    {formatQuintal(getDualUnitPrices(summary.spreadQuintal, '₹/Quintal').perQuintal)}
                  </div>
                  <div className="text-xs font-semibold text-[#C7DACD]">
                    {formatKg(getDualUnitPrices(summary.spreadQuintal, '₹/Quintal').perKg)}
                  </div>
                  <div className="mt-1.5 text-sm text-[#C7DACD]">
                    {t('marketsReporting')}: {reportingMarkets.length} / 5
                  </div>
                </div>
              </div>

              {/* Market Bar Comparison Chart */}
              <div className="rounded-3xl bg-white border border-[#E1E8DD] p-6 shadow-sm">
                <h2 className="text-lg font-extrabold text-[#12372A]">
                  {pickName(data.crop.name_en, data.crop.name_kn)} —{' '}
                  {data.selectedDate ? formatDateDisplay(data.selectedDate) : ''}
                </h2>
                <p className="text-xs text-[#436850] mt-0.5">{t('trendChartSubtitle')}</p>
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6EDE3" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#12372A' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#436850' }} />
                      <Tooltip
                        formatter={(val: number) => {
                          const d = getDualUnitPrices(val, '₹/Quintal');
                          return `${formatQuintal(d.perQuintal)} (${formatKg(d.perKg)})`;
                        }}
                      />
                      <Legend />
                      <Bar dataKey="min" name={t('colMinPrice')} fill="#81C784" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="modal" name={t('colModalPrice')} fill="#2E7D32" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="max" name={t('colMaxPrice')} fill="#12372A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          ) : (
            <div
              data-testid="insufficient-comparison-state"
              className="rounded-3xl bg-white border border-[#E1E8DD] p-10 text-center"
            >
              <AlertCircle className="mx-auto h-8 w-8 text-[#B28900]" />
              <p className="mt-3 text-base font-bold text-[#12372A]">
                {t('notEnoughForComparison')}
              </p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
