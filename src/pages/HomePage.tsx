import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Search, ShieldCheck, TrendingUp } from 'lucide-react';
import { api } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import type { CatalogData } from '../types';

export function HomePage() {
  const { t, pickName } = useLanguage();
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('all');

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch(() => {});
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (selectedDistrict && selectedDistrict !== 'all') params.set('district', selectedDistrict);
    navigate(`/prices${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const baseUrl = import.meta.env.BASE_URL;

  const categoryCards = [
    {
      slug: 'vegetables' as const,
      title: t('navVegetables'),
      desc: t('vegetablesDesc'),
      count: 10,
      image: `${baseUrl}images/cat-vegetables.jpg`,
    },
    {
      slug: 'fruits' as const,
      title: t('navFruits'),
      desc: t('fruitsDesc'),
      count: 8,
      image: `${baseUrl}images/cat-fruits.jpg`,
    },
    {
      slug: 'grains' as const,
      title: t('navGrains'),
      desc: t('grainsDesc'),
      count: 8,
      image: `${baseUrl}images/cat-grains.jpg`,
    },
  ];

  const districts = catalog?.districts ?? [
    { id: 1, slug: 'hubballi', name_en: 'Hubballi', name_kn: 'ಹುಬ್ಬಳ್ಳಿ' },
    { id: 2, slug: 'davanagere', name_en: 'Davanagere', name_kn: 'ದಾವಣಗೆರೆ' },
    { id: 3, slug: 'bengaluru', name_en: 'Bengaluru', name_kn: 'ಬೆಂಗಳೂರು' },
    { id: 4, slug: 'mysuru', name_en: 'Mysuru', name_kn: 'ಮೈಸೂರು' },
    { id: 5, slug: 'kolar', name_en: 'Kolar', name_kn: 'ಕೋಲಾರ' },
  ];

  return (
    <div>
      {/* Full-Width Hero Section */}
      <section className="relative overflow-hidden min-h-[540px] sm:min-h-[600px] flex items-center">
        <img
          src={`${baseUrl}images/hero-farm.jpg`}
          alt="Green farming fields, rolling hills, palm trees, and farmer carrying harvested crops in Karnataka"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Dark Green Transparent Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0B251B]/80 via-[#12372A]/72 to-[#091F16]/88"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 flex flex-col items-center text-center">
          {/* Golden-Yellow Tagline */}
          <p className="inline-flex items-center gap-2 rounded-full bg-[#12372A]/75 border border-[#F4C430]/40 px-4 py-1.5 text-xs sm:text-sm font-extrabold tracking-widest text-[#F4C430] uppercase shadow-sm backdrop-blur-xs">
            {t('tagline')}
          </p>

          {/* Main Bold White Heading */}
          <h1 className="mt-5 max-w-4xl text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight drop-shadow-sm">
            {t('heroTitle')}
          </h1>

          {/* Description */}
          <p className="mt-4 max-w-2xl text-base sm:text-lg text-[#E6F0E8] leading-relaxed">
            {t('heroDescription')}
          </p>

          {/* Large Rounded White Crop Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mt-10 w-full max-w-4xl rounded-3xl sm:rounded-full bg-white p-2.5 sm:p-2 shadow-2xl border border-white/40"
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Crop Search Input */}
              <div className="relative flex-1 flex items-center">
                <Search className="pointer-events-none absolute left-4 h-5 w-5 text-[#436850]" />
                <input
                  type="text"
                  list="predefined-crops-datalist"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  aria-label={t('searchPlaceholder')}
                  className="w-full rounded-2xl sm:rounded-full bg-transparent py-3.5 pl-11 pr-4 text-sm sm:text-base font-medium text-[#12372A] placeholder:text-[#6B8572] focus:outline-none"
                />
                <datalist id="predefined-crops-datalist">
                  {catalog?.crops.map((crop) => (
                    <option key={crop.id} value={pickName(crop.name_en, crop.name_kn)} />
                  ))}
                </datalist>
              </div>

              <div className="hidden sm:block h-8 w-px bg-[#DDE6DA]" />

              {/* District Dropdown (Strictly 5 Selected Districts + All Districts) */}
              <div className="relative sm:w-56 flex items-center">
                <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#2E7D32]" />
                <select
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  aria-label={t('filterDistrict')}
                  className="w-full appearance-none rounded-2xl sm:rounded-full bg-[#FAF8F2] sm:bg-transparent py-3.5 pl-10 pr-8 text-sm sm:text-base font-semibold text-[#12372A] focus:outline-none cursor-pointer"
                >
                  <option value="all">{t('allDistricts')}</option>
                  {districts.map((dist) => (
                    <option key={dist.slug} value={dist.slug}>
                      {pickName(dist.name_en, dist.name_kn)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Green Search Button */}
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-2xl sm:rounded-full bg-[#2E7D32] hover:bg-[#236327] px-7 py-3.5 text-sm sm:text-base font-bold text-white shadow-md transition cursor-pointer"
              >
                <Search className="h-4 w-4" />
                <span>{t('searchButton')}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Three Main Category Cards Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#12372A] tracking-tight">
            {t('categoriesHeading')}
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#436850]">{t('categoriesSubheading')}</p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-3">
          {categoryCards.map((card) => (
            <Link
              key={card.slug}
              to={`/prices?category=${card.slug}`}
              className="group f2p-card-hover flex flex-col overflow-hidden rounded-3xl bg-white border border-[#E1E8DD] shadow-md hover:shadow-xl"
            >
              <div className="relative h-56 sm:h-64 overflow-hidden">
                <img
                  src={card.image}
                  alt={card.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#12372A]/75 via-transparent to-transparent" />
                <span className="absolute top-4 right-4 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#12372A] shadow-sm">
                  {card.count} {t('itemsCount')}
                </span>
                <h3 className="absolute bottom-4 left-5 text-2xl font-extrabold text-white tracking-tight">
                  {card.title}
                </h3>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <p className="text-sm text-[#436850] leading-relaxed">{card.desc}</p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#2E7D32] group-hover:text-[#12372A]">
                  <span>{t('viewCategoryPrices')}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Helpful Action Bar Below Categories (No District Cards) */}
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            to="/compare"
            className="flex items-center justify-between rounded-2xl bg-white border border-[#DCE5D8] p-5 shadow-xs hover:border-[#2E7D32] hover:shadow-md transition"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF5EC] text-[#2E7D32]">
                <TrendingUp className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#12372A]">{t('navPriceComparison')}</h3>
                <p className="text-xs sm:text-sm text-[#436850]">{t('compareSubtitle')}</p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-[#2E7D32] shrink-0" />
          </Link>

          <Link
            to="/prices"
            className="flex items-center justify-between rounded-2xl bg-[#12372A] p-5 text-white shadow-xs hover:bg-[#1A4B3A] transition"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1F5642] text-[#F4C430]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{t('navMarketPrices')}</h3>
                <p className="text-xs sm:text-sm text-[#C7DACD]">{t('marketPricesSubtitle')}</p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-[#F4C430] shrink-0" />
          </Link>
        </div>
      </section>
    </div>
  );
}
