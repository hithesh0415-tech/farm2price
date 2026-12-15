import React, { createContext, useContext, useEffect, useState } from 'react';
import { translations } from '../i18n/translations';
import type { Language } from '../types';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
  pickName: (en: string, kn: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_KEY = 'farm2price_lang';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'kn' ? 'kn' : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next: Language) => setLangState(next);

  const t = (key: string): string => {
    return translations[lang][key] ?? translations.en[key] ?? key;
  };

  const pickName = (en: string, kn: string): string => {
    return lang === 'kn' && kn ? kn : en;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, pickName }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
