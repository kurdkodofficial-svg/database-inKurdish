import { FieldDefinition, SheetModel, SheetRecord } from '../types';
import { ClientFormulaEngine } from './formulaEngine';

export interface ParsedCsvData {
  headers: string[];
  rows: string[][];
  fileName: string;
}

export interface ColumnMappingItem {
  csvHeader: string;
  csvIndex: number;
  targetFieldKey: string; // empty string means ignored/unmapped
  confidence: 'EXACT' | 'HIGH' | 'FUZZY' | 'NONE';
}

/**
 * Robust RFC 4180 compliant CSV parser that handles quotes, commas inside fields,
 * escaped quotes, and different line endings (\r\n, \n).
 */
export function parseCsvContent(csvText: string, fileName = 'data.csv'): ParsedCsvData {
  // Strip UTF-8 BOM if present
  let cleanText = csvText;
  if (cleanText.charCodeAt(0) === 0xfeff) {
    cleanText = cleanText.slice(1);
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped quote: "" -> "
        currentField += '"';
        i++; // skip next quote
      } else {
        // Toggle quote mode
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      // Delimiter outside quotes
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      // Line break outside quotes
      currentRow.push(currentField.trim());
      currentField = '';

      // Skip \r\n pair
      if (char === '\r' && nextChar === '\n') {
        i++;
      }

      // Only push non-empty rows
      if (currentRow.some((field) => field.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += char;
    }
  }

  // Push remaining field & row
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((field) => field.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) {
    return { headers: [], rows: [], fileName };
  }

  const headers = rows[0].map((h) => h.replace(/^["']|["']$/g, '').trim());
  const dataRows = rows.slice(1);

  return {
    headers,
    rows: dataRows,
    fileName,
  };
}

/**
 * Normalizes text for comparison (lowercased, removes non-alphanumeric Kurdish/English/Arabic punctuation)
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[_\-\s\(\)\[\]\/\\]+/g, '')
    .trim();
}

/**
 * Automatically maps CSV headers to existing sheet fields.
 */
export function autoMapCsvColumns(
  csvHeaders: string[],
  sheetFields: FieldDefinition[]
): ColumnMappingItem[] {
  const usedFieldKeys = new Set<string>();

  return csvHeaders.map((header, index) => {
    const normHeader = normalizeText(header);

    // 1. Exact match on field key (e.g. "customer_name", "price_usd")
    const exactKeyField = sheetFields.find(
      (f) => !usedFieldKeys.has(f.key) && normalizeText(f.key) === normHeader
    );
    if (exactKeyField) {
      usedFieldKeys.add(exactKeyField.key);
      return {
        csvHeader: header,
        csvIndex: index,
        targetFieldKey: exactKeyField.key,
        confidence: 'EXACT',
      };
    }

    // 2. Exact match on localized field names (Kurdish, Arabic, English)
    const exactNameField = sheetFields.find((f) => {
      if (usedFieldKeys.has(f.key)) return false;
      return (
        normalizeText(f.nameKuSorani) === normHeader ||
        normalizeText(f.nameKuBadini) === normHeader ||
        normalizeText(f.nameKuKurmanji) === normHeader ||
        normalizeText(f.nameAr) === normHeader ||
        normalizeText(f.nameEn) === normHeader
      );
    });
    if (exactNameField) {
      usedFieldKeys.add(exactNameField.key);
      return {
        csvHeader: header,
        csvIndex: index,
        targetFieldKey: exactNameField.key,
        confidence: 'HIGH',
      };
    }

    // 3. Substring / Synonym matching
    const synonymField = sheetFields.find((f) => {
      if (usedFieldKeys.has(f.key)) return false;

      const normKey = normalizeText(f.key);
      const normEn = normalizeText(f.nameEn);
      const normSorani = normalizeText(f.nameKuSorani);

      // Name matches
      if (
        (normHeader.includes('name') || normHeader.includes('ناو') || normHeader.includes('اسم')) &&
        (normKey.includes('name') || normSorani.includes('ناو'))
      ) {
        return true;
      }

      // Quantity matches
      if (
        (normHeader.includes('qty') || normHeader.includes('quantity') || normHeader.includes('بڕ') || normHeader.includes('دانە') || normHeader.includes('كمية')) &&
        (normKey.includes('qty') || normSorani.includes('بڕ') || normSorani.includes('دانە'))
      ) {
        return true;
      }

      // Price matches
      if (
        (normHeader.includes('price') || normHeader.includes('نرخ') || normHeader.includes('سعر') || normHeader.includes('cost')) &&
        (normKey.includes('price') || normKey.includes('cost') || normSorani.includes('نرخ'))
      ) {
        return true;
      }

      // Phone matches
      if (
        (normHeader.includes('phone') || normHeader.includes('مۆبایل') || normHeader.includes('تەلەفۆن') || normHeader.includes('هاتف')) &&
        (normKey.includes('phone') || normSorani.includes('مۆبایل') || normSorani.includes('تەلەفۆن'))
      ) {
        return true;
      }

      // City / Location matches
      if (
        (normHeader.includes('city') || normHeader.includes('شار') || normHeader.includes('مدينة')) &&
        (normKey.includes('city') || normSorani.includes('شار'))
      ) {
        return true;
      }

      // Status matches
      if (
        (normHeader.includes('status') || normHeader.includes('دۆخ') || normHeader.includes('حالة')) &&
        (normKey.includes('status') || normSorani.includes('دۆخ'))
      ) {
        return true;
      }

      // Date matches
      if (
        (normHeader.includes('date') || normHeader.includes('بەروار') || normHeader.includes('تاريخ')) &&
        (normKey.includes('date') || normSorani.includes('بەروار'))
      ) {
        return true;
      }

      // Substring fallback
      return normKey.includes(normHeader) || normHeader.includes(normKey) || normSorani.includes(normHeader);
    });

    if (synonymField) {
      usedFieldKeys.add(synonymField.key);
      return {
        csvHeader: header,
        csvIndex: index,
        targetFieldKey: synonymField.key,
        confidence: 'FUZZY',
      };
    }

    // No mapping found
    return {
      csvHeader: header,
      csvIndex: index,
      targetFieldKey: '',
      confidence: 'NONE',
    };
  });
}

/**
 * Transforms parsed CSV rows into typed SheetRecords using the mapping,
 * applies default values for missing columns, and triggers formula evaluation.
 */
export function generateRecordsFromCsv(
  rows: string[][],
  mappings: ColumnMappingItem[],
  sheet: SheetModel,
  exchangeRate: number
): SheetRecord[] {
  // Create an active mapping index -> fieldKey
  const activeMappings = mappings.filter((m) => m.targetFieldKey && m.targetFieldKey.trim() !== '');

  return rows.map((rowCells, rowIndex) => {
    const recordId = `rec_csv_${Date.now()}_${rowIndex + 1}`;
    const newRecord: SheetRecord = { id: recordId };

    // Fill defaults for all sheet fields first
    sheet.fields.forEach((field) => {
      if (field.key === 'inv_number') {
        newRecord[field.key] = `INV-IMP-${1000 + rowIndex}`;
      } else if (field.key === 'sku') {
        newRecord[field.key] = `SKU-IMP-${100 + rowIndex}`;
      } else if (field.type === 'NUMBER' || field.type === 'CURRENCY_USD' || field.type === 'CURRENCY_IQD') {
        newRecord[field.key] = 0;
      } else if (field.type === 'DROPDOWN' && field.options?.length) {
        newRecord[field.key] = field.options[0];
      } else {
        newRecord[field.key] = '';
      }
    });

    // Populate values from mapped CSV columns
    activeMappings.forEach((mapItem) => {
      const rawVal = rowCells[mapItem.csvIndex];
      if (rawVal !== undefined && rawVal !== null) {
        const fieldDef = sheet.fields.find((f) => f.key === mapItem.targetFieldKey);
        if (!fieldDef) return;

        // Clean up string value
        const cleanVal = String(rawVal).trim().replace(/^["']|["']$/g, '');

        if (fieldDef.type === 'NUMBER' || fieldDef.type === 'CURRENCY_USD' || fieldDef.type === 'CURRENCY_IQD') {
          // Parse number: remove commas, currency signs
          const num = parseFloat(cleanVal.replace(/[$,د.عIQD\s]/g, '').replace(/,/g, ''));
          newRecord[fieldDef.key] = isNaN(num) ? 0 : num;
        } else {
          newRecord[fieldDef.key] = cleanVal;
        }
      }
    });

    // Run formula engine for dynamic columns (e.g. total_usd, total_iqd, final_balance_usd, margin)
    return ClientFormulaEngine.evaluateRecord(newRecord, exchangeRate);
  });
}
