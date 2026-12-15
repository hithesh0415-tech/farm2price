import { Link } from 'react-router-dom';
import { Farm2PriceLogo } from './Farm2PriceLogo';
import { useLanguage } from '../context/LanguageContext';

export function Footer() {
  const { lang, setLang, t, pickName } = useLanguage();

  const markets = [
    { en: 'Hubballi – Amargol APMC', kn: 'ಹುಬ್ಬಳ್ಳಿ – ಅಮರಗೋಳ ಎಪಿಎಂಸಿ' },
    { en: 'Davanagere – Davanagere APMC', kn: 'ದಾವಣಗೆರೆ – ದಾವಣಗೆರೆ ಎಪಿಎಂಸಿ' },
    { en: 'Bengaluru – Yeshwanthpur APMC', kn: 'ಬೆಂಗಳೂರು – ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ' },
    { en: 'Mysuru – Bandipalya APMC', kn: 'ಮೈಸೂರು – ಬಂಡಿಪಾಳ್ಯ ಎಪಿಎಂಸಿ' },
    { en: 'Kolar – Kolar APMC', kn: 'ಕೋಲಾರ – ಕೋಲಾರ ಎಪಿಎಂಸಿ' },
  ];

  return (
    <footer className="bg-[#12372A] text-[#E8F1EB] border-t border-[#1E4D3B]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand & Description */}
          <div className="space-y-4">
            <Farm2PriceLogo variant="dark-bg" size="md" />
            <p className="text-sm leading-relaxed text-[#C7DACD]">{t('footerDesc')}</p>
            <div className="inline-flex items-center rounded-full border border-[#2D624E] bg-[#184736] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-full px-3 py-1 transition cursor-pointer ${
                  lang === 'en' ? 'bg-[#F4C430] text-[#12372A]' : 'text-[#C7DACD] hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                className={`rounded-full px-3 py-1 transition cursor-pointer ${
                  lang === 'kn' ? 'bg-[#F4C430] text-[#12372A]' : 'text-[#C7DACD] hover:text-white'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#F4C430]">
              {t('footerQuickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-[#D2E3D7] hover:text-white transition">
                  {t('navHome')}
                </Link>
              </li>
              <li>
                <Link to="/prices" className="text-[#D2E3D7] hover:text-white transition">
                  {t('navMarketPrices')}
                </Link>
              </li>
              <li>
                <Link to="/compare" className="text-[#D2E3D7] hover:text-white transition">
                  {t('navPriceComparison')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-[#D2E3D7] hover:text-white transition">
                  {t('navAbout')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-[#D2E3D7] hover:text-white transition">
                  {t('navUserLogin')}
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-[#D2E3D7] hover:text-white transition">
                  {t('navAdminLogin')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Categories & Contact */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#F4C430]">
              {t('footerCategories')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to="/prices?category=vegetables"
                  className="text-[#D2E3D7] hover:text-white transition"
                >
                  {t('navVegetables')} (10)
                </Link>
              </li>
              <li>
                <Link
                  to="/prices?category=fruits"
                  className="text-[#D2E3D7] hover:text-white transition"
                >
                  {t('navFruits')} (8)
                </Link>
              </li>
              <li>
                <Link
                  to="/prices?category=grains"
                  className="text-[#D2E3D7] hover:text-white transition"
                >
                  {t('navGrains')} (8)
                </Link>
              </li>
            </ul>

            <h4 className="mt-6 text-sm font-bold uppercase tracking-wider text-[#F4C430]">
              {t('navContact')}
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-[#C7DACD]">
              <a href="mailto:support@farm2price.in" className="hover:text-white hover:underline">
                support@farm2price.in
              </a>
              <br />
              {t('contactLocationValue')}
            </p>
            <Link
              to="/contact"
              className="mt-2 inline-block text-sm font-semibold text-[#F4C430] hover:underline"
            >
              {t('contactSubmit')} →
            </Link>
          </div>

          {/* Selected Karnataka Markets */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#F4C430]">
              {t('footerSelectedMarkets')}
            </h3>
            <ul className="mt-4 space-y-2 text-sm text-[#D2E3D7]">
              {markets.map((m) => (
                <li key={m.en} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#43A047] shrink-0" />
                  <span>{pickName(m.en, m.kn)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Disclaimer & Copyright */}
        <div className="mt-10 border-t border-[#255744] pt-6 space-y-3">
          <p className="rounded-xl bg-[#0D2B20] border border-[#22513E] px-4 py-3 text-xs leading-relaxed text-[#BFD4C6]">
            {t('footerDisclaimer')}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9BBAA6]">
            <span>{t('footerCopyright')}</span>
            <span>{t('tagline')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
