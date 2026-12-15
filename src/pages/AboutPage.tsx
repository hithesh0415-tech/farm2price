import { MapPin } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function AboutPage() {
  const { t, pickName } = useLanguage();

  const markets = [
    { distEn: 'Hubballi', distKn: 'ಹುಬ್ಬಳ್ಳಿ', mktEn: 'Amargol APMC', mktKn: 'ಅಮರಗೋಳ ಎಪಿಎಂಸಿ' },
    { distEn: 'Davanagere', distKn: 'ದಾವಣಗೆರೆ', mktEn: 'Davanagere APMC', mktKn: 'ದಾವಣಗೆರೆ ಎಪಿಎಂಸಿ' },
    { distEn: 'Bengaluru', distKn: 'ಬೆಂಗಳೂರು', mktEn: 'Yeshwanthpur APMC', mktKn: 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ' },
    { distEn: 'Mysuru', distKn: 'ಮೈಸೂರು', mktEn: 'Bandipalya APMC', mktKn: 'ಬಂಡಿಪಾಳ್ಯ ಎಪಿಎಂಸಿ' },
    { distEn: 'Kolar', distKn: 'ಕೋಲಾರ', mktEn: 'Kolar APMC', mktKn: 'ಕೋಲಾರ ಎಪಿಎಂಸಿ' },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <section className="space-y-5">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#3F6B48] tracking-tight">
            {t('aboutTitle')}
          </h1>
          <p className="mt-2 text-base sm:text-lg font-bold text-[#1F3524]">
            {t('aboutTaglineLine')}
          </p>
        </div>

        <p className="text-base leading-relaxed text-[#435847]">{t('aboutLead')}</p>
        <p className="text-base leading-relaxed text-[#435847]">{t('aboutBody1')}</p>
      </section>

      <section className="space-y-4 pt-2 border-t border-[#E3EAE0]">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#3F6B48] tracking-tight">
          {t('aboutDataSourceTitle')}
        </h2>
        <p className="text-base leading-relaxed text-[#435847]">{t('aboutDataSourceBody')}</p>

        <div className="pt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {markets.map((m) => (
            <div
              key={m.distEn}
              className="rounded-2xl bg-white border border-[#DCE5D8] p-4 shadow-xs"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2E7D32]">
                <MapPin className="h-3.5 w-3.5" />
                <span>{pickName(m.distEn, m.distKn)}</span>
              </div>
              <div className="mt-1 text-sm font-extrabold text-[#12372A]">
                {pickName(m.mktEn, m.mktKn)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
