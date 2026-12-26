import { Dialect } from '../types';
import { DialectMeta, TranslationSchema } from './types';
import { ku_sorani } from './ku_sorani';
import { ku_badini } from './ku_badini';
import { ku_kurmanji } from './ku_kurmanji';
import { ar } from './ar';
import { ar_iraqi } from './ar_iraqi';
import { en } from './en';
import { ku_hawrami } from './ku_hawrami';

export * from './types';
export { ku_sorani, ku_badini, ku_kurmanji, ar, ar_iraqi, en, ku_hawrami };

export const DIALECT_METADATA: Record<Dialect, DialectMeta> = {
  ku_sorani: {
    code: 'ku_sorani',
    name: 'Kurdish (Sorani)',
    native: 'کوردی (سۆرانی)',
    region: 'هەولێر، سلێمانی، کەرکووک',
    script: 'ئەلفوبێی کوردی (ئارامی)',
    dir: 'rtl',
    flag: '☀️',
    greeting: 'سڵاو لە کوردستان',
  },
  ku_badini: {
    code: 'ku_badini',
    name: 'Kurdish (Badini)',
    native: 'کوردی (بادینی)',
    region: 'دهۆک، زاخۆ، ئامێدی',
    script: 'ئەلفوبێیا کوردی (ئارامی)',
    dir: 'rtl',
    flag: '⛰️',
    greeting: 'سلاڤ ل تە بن',
  },
  ku_kurmanji: {
    code: 'ku_kurmanji',
    name: 'Kurdish (Kurmanji)',
    native: 'Kurdî (Kurmancî)',
    region: 'Amed, Wan, Rojava, Qamişlo',
    script: 'Alfabeya Hawar (Latînî)',
    dir: 'ltr',
    flag: '🌿',
    greeting: 'Rojbaş û silav',
  },
  ar: {
    code: 'ar',
    name: 'Arabic (Standard)',
    native: 'العربية (الفصحى)',
    region: 'الوطن العربي والرسمي',
    script: 'الأبجدية العربية الفصحى',
    dir: 'rtl',
    flag: '🌍',
    greeting: 'أهلاً وسهلاً بكم',
  },
  ar_iraqi: {
    code: 'ar_iraqi',
    name: 'Arabic (Iraqi Dialect)',
    native: 'العربية (اللهجة العراقية)',
    region: 'بغداد، البصرة، الموصل، عموم العراق',
    script: 'الأبجدية العربية (لهجة دارجة)',
    dir: 'rtl',
    flag: '🇮🇶',
    greeting: 'هلو وكل الهلا بيكم',
  },
  en: {
    code: 'en',
    name: 'English',
    native: 'English',
    region: 'International / Global',
    script: 'Latin Alphabet',
    dir: 'ltr',
    flag: '🌐',
    greeting: 'Welcome to Magic Platform',
  },
  ku_hawrami: {
    code: 'ku_hawrami',
    name: 'Kurdish (Hawrami)',
    native: 'هەورامی',
    region: 'پاوە، تەوێڵە، بیارە',
    script: 'ئەلفوبێی کوردی',
    dir: 'rtl',
    flag: '🌸',
    greeting: 'وەشی و سڵامەتی',
  },
};

export const DICTIONARIES: Record<Dialect, TranslationSchema> = {
  ku_sorani,
  ku_badini,
  ku_kurmanji,
  ar,
  ar_iraqi,
  en,
  ku_hawrami,
};

/**
 * Returns true if the dialect requires Right-to-Left (RTL) text flow.
 */
export function isRtlDialect(dialect: Dialect): boolean {
  return DIALECT_METADATA[dialect]?.dir === 'rtl';
}

/**
 * Gets translated text for a specific key and dialect with fallback.
 */
export function getUIText(key: keyof TranslationSchema | string, dialect: Dialect): string {
  const dict = DICTIONARIES[dialect] || DICTIONARIES.ku_sorani;
  if ((dict as any)[key]) {
    return (dict as any)[key];
  }
  return (DICTIONARIES.ku_sorani as any)[key] || (DICTIONARIES.en as any)[key] || key;
}

/**
 * Translates field and sheet model names based on current dialect.
 */
export function getFieldName(
  field: { 
    nameKuSorani: string; 
    nameKuBadini: string; 
    nameKuKurmanji: string; 
    nameAr: string; 
    nameEn: string;
  }, 
  dialect: Dialect
): string {
  if (!field) return '';
  switch (dialect) {
    case 'ku_sorani':
    case 'ku_hawrami':
      return field.nameKuSorani || field.nameEn;
    case 'ku_badini':
      return field.nameKuBadini || field.nameKuSorani || field.nameEn;
    case 'ku_kurmanji':
      return field.nameKuKurmanji || field.nameEn;
    case 'ar':
    case 'ar_iraqi':
      return field.nameAr || field.nameEn;
    case 'en':
      return field.nameEn || field.nameKuSorani;
    default:
      return field.nameKuSorani || field.nameEn;
  }
}
