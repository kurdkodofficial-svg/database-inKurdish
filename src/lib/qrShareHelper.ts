import { SheetModel, SheetRecord, Dialect } from '../types';

export interface PublicRecordFieldSummary {
  key: string;
  nameKu: string;
  nameAr?: string;
  nameEn?: string;
  type: string;
}

export interface EncodedRecordPayload {
  sId: string;
  sSlug?: string;
  sNameKu: string;
  sNameAr?: string;
  sNameEn?: string;
  fields: PublicRecordFieldSummary[];
  row: SheetRecord;
  createdAt: string;
}

export interface DecodedPublicRecord {
  sheetId: string;
  recordId: string;
  sheetTitleKu: string;
  sheetTitleAr: string;
  sheetTitleEn: string;
  fields: Array<{
    key: string;
    label: string;
    type: string;
    value: any;
  }>;
  rawRecord: SheetRecord;
  createdAt: string;
  isVerified: boolean;
}

/**
 * Encodes record details into a URL-safe Base64 string that survives cross-device scanning.
 */
function safeBase64Encode(str: string): string {
  try {
    return btoa(
      encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) => {
        return String.fromCharCode(parseInt(p1, 16));
      })
    );
  } catch (e) {
    console.warn('safeBase64Encode error:', e);
    return btoa(str);
  }
}

/**
 * Decodes URL-safe Base64 string back to unicode string.
 */
function safeBase64Decode(str: string): string {
  try {
    return decodeURIComponent(
      Array.prototype.map
        .call(atob(str), (c: string) => {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join('')
    );
  } catch (e) {
    console.warn('safeBase64Decode error:', e);
    return atob(str);
  }
}

/**
 * Generate a complete public sharing URL with embedded verified record data
 */
export function generatePublicRecordUrl(sheet: SheetModel, record: SheetRecord): string {
  const baseUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://ais-pre-w43e4k7tswey7hi75z637q-779540589410.europe-west2.run.app';

  const payload: EncodedRecordPayload = {
    sId: sheet.id,
    sSlug: sheet.slug,
    sNameKu: sheet.nameKuSorani,
    sNameAr: sheet.nameAr,
    sNameEn: sheet.nameEn,
    fields: sheet.fields.map((f) => ({
      key: f.key,
      nameKu: f.nameKuSorani,
      nameAr: f.nameAr,
      nameEn: f.nameEn,
      type: f.type,
    })),
    row: record,
    createdAt: new Date().toISOString(),
  };

  const jsonStr = JSON.stringify(payload);
  const encoded = safeBase64Encode(jsonStr);

  const url = new URL(baseUrl);
  url.searchParams.set('view', 'public_record');
  url.searchParams.set('s', sheet.id);
  url.searchParams.set('r', String(record.id));
  url.searchParams.set('d', encoded);

  return url.toString();
}

/**
 * Parse public record parameter from current URL or query string
 */
export function parsePublicRecordFromUrl(
  searchString: string,
  fallbackSheets: SheetModel[] = []
): DecodedPublicRecord | null {
  if (!searchString) return null;

  try {
    const params = new URLSearchParams(searchString);
    const view = params.get('view');
    const sheetId = params.get('s') || params.get('sheetId');
    const recordId = params.get('r') || params.get('recordId');
    const encodedPayload = params.get('d');

    // Only process if view is public_record or record params are explicitly provided
    if (view !== 'public_record' && !encodedPayload && !recordId) {
      return null;
    }

    // 1. Try decoding embedded payload first (works across phones and separate browsers)
    if (encodedPayload) {
      try {
        const decodedJson = safeBase64Decode(encodedPayload);
        const data: EncodedRecordPayload = JSON.parse(decodedJson);

        if (data && data.row) {
          return {
            sheetId: data.sId || sheetId || 'unknown',
            recordId: String(data.row.id || recordId || 'unknown'),
            sheetTitleKu: data.sNameKu || 'خشتەی گشتی',
            sheetTitleAr: data.sNameAr || 'جدول عام',
            sheetTitleEn: data.sNameEn || 'Public Sheet Record',
            fields: (data.fields || []).map((f) => ({
              key: f.key,
              label: f.nameKu || f.key,
              type: f.type || 'TEXT',
              value: data.row[f.key],
            })),
            rawRecord: data.row,
            createdAt: data.createdAt || new Date().toISOString(),
            isVerified: true,
          };
        }
      } catch (err) {
        console.warn('Failed to parse embedded record payload, attempting fallback:', err);
      }
    }

    // 2. Fallback: match from local sheets if available
    if (sheetId && recordId && fallbackSheets.length > 0) {
      const matchedSheet = fallbackSheets.find((s) => s.id === sheetId || s.slug === sheetId);
      if (matchedSheet) {
        const matchedRecord = matchedSheet.records.find((r) => String(r.id) === String(recordId));
        if (matchedRecord) {
          return {
            sheetId: matchedSheet.id,
            recordId: String(matchedRecord.id),
            sheetTitleKu: matchedSheet.nameKuSorani,
            sheetTitleAr: matchedSheet.nameAr || matchedSheet.nameKuSorani,
            sheetTitleEn: matchedSheet.nameEn || matchedSheet.nameKuSorani,
            fields: matchedSheet.fields.map((f) => ({
              key: f.key,
              label: f.nameKuSorani,
              type: f.type,
              value: matchedRecord[f.key],
            })),
            rawRecord: matchedRecord,
            createdAt: new Date().toISOString(),
            isVerified: true,
          };
        }
      }
    }
  } catch (e) {
    console.error('Error in parsePublicRecordFromUrl:', e);
  }

  return null;
}

/**
 * Format field value with respect to type and currency
 */
export function formatFieldValue(value: any, type: string, exchangeRate: number = 1500): {
  display: string;
  isStatus?: boolean;
  statusColor?: string;
} {
  if (value === null || value === undefined || value === '') {
    return { display: '—' };
  }

  if (type === 'CURRENCY_USD') {
    const num = Number(value);
    if (!isNaN(num)) {
      return { display: `$${num.toLocaleString('en-US')}` };
    }
  }

  if (type === 'CURRENCY_IQD') {
    const num = Number(value);
    if (!isNaN(num)) {
      return { display: `${num.toLocaleString('en-US')} د.ع` };
    }
  }

  if (type === 'NUMBER') {
    const num = Number(value);
    if (!isNaN(num)) {
      return { display: num.toLocaleString('en-US') };
    }
  }

  const strVal = String(value);

  // Status-like strings
  if (
    strVal.includes('پارەدراو') ||
    strVal.includes('Paid') ||
    strVal.includes('پەسەندکراو') ||
    strVal.includes('Approved') ||
    strVal.includes('چالاک') ||
    strVal.includes('Active')
  ) {
    return {
      display: strVal,
      isStatus: true,
      statusColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    };
  }

  if (
    strVal.includes('چاوەڕوان') ||
    strVal.includes('Pending') ||
    strVal.includes('پێداچوونەوە') ||
    strVal.includes('Review')
  ) {
    return {
      display: strVal,
      isStatus: true,
      statusColor: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    };
  }

  if (
    strVal.includes('ڕەتکراوە') ||
    strVal.includes('Rejected') ||
    strVal.includes('ڕاگیراو') ||
    strVal.includes('Blocked') ||
    strVal.includes('پێنەدراو') ||
    strVal.includes('Unpaid')
  ) {
    return {
      display: strVal,
      isStatus: true,
      statusColor: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    };
  }

  return { display: strVal };
}
