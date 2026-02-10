'use client';

import { useLanguage } from '@/lib/i18n/context';
import enTranslations from '@/lib/i18n/translations/en.json';
import deTranslations from '@/lib/i18n/translations/de.json';

const translations = {
  en: enTranslations,
  de: deTranslations,
};

type TranslationKey = keyof typeof enTranslations;
type NestedKey<T> = T extends object
  ? {
      [K in keyof T]: K extends string
        ? T[K] extends object
          ? `${K}.${NestedKey<T[K]>}`
          : K
        : never;
    }[keyof T]
  : never;

type TranslationPath = NestedKey<typeof enTranslations>;

export function useTranslation() {
  const { language } = useLanguage();
  const t = translations[language];

  function translate(path: TranslationPath, vars?: Record<string, string | number>): string {
    const keys = path.split('.') as (keyof typeof enTranslations)[];
    let value: any = t;
    for (const key of keys) {
      value = value?.[key];
      if (value === undefined) {
        console.warn(`Translation missing for key: ${path}`);
        return path;
      }
    }
    let out = typeof value === 'string' ? value : path;
    if (vars) {
      out = out.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{{${k}}}`));
    }
    return out;
  }

  return { t: translate, language };
}
