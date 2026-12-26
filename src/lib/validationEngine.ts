import { FieldDefinition, SheetModel, Dialect } from '../types';
import { getFieldName } from '../data/translations';

export interface CellValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates a single cell value against its field schema and validation rules.
 */
export function validateCellValue(value: any, field: FieldDefinition): CellValidationResult {
  const strVal = String(value ?? '').trim();

  // 1. Required rule check
  if (field.required && strVal === '') {
    return {
      isValid: false,
      error: 'ئەم خانەیە پێویستە (Required field)',
    };
  }

  // If empty and not required, pass
  if (strVal === '') {
    return { isValid: true };
  }

  const rules = field.validation;
  if (!rules) {
    return { isValid: true };
  }

  // 2. Numeric / Currency rules
  if (field.type === 'NUMBER' || field.type === 'CURRENCY_USD' || field.type === 'CURRENCY_IQD') {
    const num = Number(value);
    if (!isNaN(num)) {
      if (rules.min !== undefined && num < rules.min) {
        return {
          isValid: false,
          error: rules.customMessage || `کەمترین بەهای ڕێگەپێدراو: ${rules.min}`,
        };
      }
      if (rules.max !== undefined && num > rules.max) {
        return {
          isValid: false,
          error: rules.customMessage || `زۆرترین بەهای ڕێگەپێدراو: ${rules.max}`,
        };
      }
    }
  }

  // 3. Text character limits
  if (field.type === 'TEXT') {
    if (rules.minLength !== undefined && strVal.length < rules.minLength) {
      return {
        isValid: false,
        error: rules.customMessage || `کەمترین درێژی ڕێگەپێدراو: ${rules.minLength} پیت`,
      };
    }
    if (rules.maxLength !== undefined && strVal.length > rules.maxLength) {
      return {
        isValid: false,
        error: rules.customMessage || `زۆرترین درێژی ڕێگەپێدراو: ${rules.maxLength} پیت`,
      };
    }
  }

  // 4. Regex Pattern match (emails, phones, barcodes)
  if (rules.pattern) {
    try {
      const reg = new RegExp(rules.pattern);
      if (!reg.test(strVal)) {
        return {
          isValid: false,
          error: rules.customMessage || 'فۆرماتی نووسین لەگەڵ یاسای دیاریکراو ناگونجێت',
        };
      }
    } catch (e) {
      console.warn('Invalid regex pattern in validation:', rules.pattern);
    }
  }

  return { isValid: true };
}

/**
 * Exports sheet records to CSV format with UTF-8 BOM for Excel & Google Sheets.
 */
export function exportSheetToCsv(sheet: SheetModel, dialect: Dialect) {
  const headers = sheet.fields.map((f) => getFieldName(f, dialect));
  const rows = sheet.records.map((r) =>
    sheet.fields.map((f) => {
      const val = r[f.key] ?? '';
      const safe = String(val).replace(/"/g, '""');
      return `"${safe}"`;
    }).join(',')
  );

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sheet.slug}_${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Exports sheet records and schema structure to JSON format.
 */
export function exportSheetToJson(sheet: SheetModel) {
  const payload = {
    exportedAt: new Date().toISOString(),
    sheet: {
      id: sheet.id,
      slug: sheet.slug,
      nameKu: sheet.nameKuSorani,
      nameEn: sheet.nameEn,
      category: sheet.category,
    },
    fields: sheet.fields.map((f) => ({
      key: f.key,
      name: f.nameKuSorani,
      type: f.type,
      required: f.required,
      validation: f.validation,
    })),
    recordsCount: sheet.records.length,
    records: sheet.records,
    metadata: sheet.metadata,
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sheet.slug}_${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
