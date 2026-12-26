import { Dialect } from '../types';
import { 
  DIALECT_METADATA, 
  DICTIONARIES, 
  getUIText as getLocaleUIText, 
  getFieldName as getLocaleFieldName,
  isRtlDialect as isLocaleRtl
} from '../locales';

export * from '../locales';

export const DIALECT_LABELS: Record<Dialect, { name: string; native: string; dir: 'rtl' | 'ltr' }> = {
  ku_sorani: { name: DIALECT_METADATA.ku_sorani.name, native: DIALECT_METADATA.ku_sorani.native, dir: 'rtl' },
  ku_badini: { name: DIALECT_METADATA.ku_badini.name, native: DIALECT_METADATA.ku_badini.native, dir: 'rtl' },
  ku_kurmanji: { name: DIALECT_METADATA.ku_kurmanji.name, native: DIALECT_METADATA.ku_kurmanji.native, dir: 'ltr' },
  ku_hawrami: { name: DIALECT_METADATA.ku_hawrami.name, native: DIALECT_METADATA.ku_hawrami.native, dir: 'rtl' },
  ar: { name: DIALECT_METADATA.ar.name, native: DIALECT_METADATA.ar.native, dir: 'rtl' },
  ar_iraqi: { name: DIALECT_METADATA.ar_iraqi.name, native: DIALECT_METADATA.ar_iraqi.native, dir: 'rtl' },
  en: { name: DIALECT_METADATA.en.name, native: DIALECT_METADATA.en.native, dir: 'ltr' },
};

// Reconstructed UI_TEXTS lookup for backward compatibility
export const UI_TEXTS: Record<string, Record<Dialect, string>> = new Proxy({}, {
  get: (_target, prop: string) => {
    return {
      ku_sorani: (DICTIONARIES.ku_sorani as any)[prop] || prop,
      ku_badini: (DICTIONARIES.ku_badini as any)[prop] || prop,
      ku_kurmanji: (DICTIONARIES.ku_kurmanji as any)[prop] || prop,
      ku_hawrami: (DICTIONARIES.ku_hawrami as any)[prop] || prop,
      ar: (DICTIONARIES.ar as any)[prop] || prop,
      ar_iraqi: (DICTIONARIES.ar_iraqi as any)[prop] || prop,
      en: (DICTIONARIES.en as any)[prop] || prop,
    };
  }
});

export const getUIText = getLocaleUIText;
export const getFieldName = getLocaleFieldName;
export const isRtlDialect = isLocaleRtl;
