export type Dialect = 'ku_sorani' | 'ku_badini' | 'ku_kurmanji' | 'ku_hawrami' | 'ar' | 'ar_iraqi' | 'en';

export type FieldType = 
  | 'TEXT'
  | 'NUMBER'
  | 'CURRENCY_USD'
  | 'CURRENCY_IQD'
  | 'FORMULA'
  | 'DROPDOWN'
  | 'DATE'
  | 'LINK_FIELD'
  | 'SUB_TABLE';

export interface FieldValidationRule {
  pattern?: string; // Regex pattern (e.g. for email, phone)
  min?: number; // Minimum numeric value
  max?: number; // Maximum numeric value
  minLength?: number; // Minimum text length
  maxLength?: number; // Maximum character limit
  customMessage?: string; // Optional custom validation message
}

export interface FieldDefinition {
  id: string;
  key: string;
  nameKuSorani: string;
  nameKuBadini: string;
  nameKuKurmanji: string;
  nameAr: string;
  nameEn: string;
  type: FieldType;
  options?: string[]; // for dropdown
  formula?: string; // e.g. "=price_usd * qty"
  linkConfig?: {
    targetSheetId: string;
    sourceKey: string;
    loadedFields: Array<{
      fromFieldKey: string;
      toFieldKey: string;
    }>;
  };
  required?: boolean;
  validation?: FieldValidationRule;
}

export interface SheetRecord {
  id: string;
  [key: string]: any;
}

export interface RowTemplate {
  id: string;
  name: string;
  description?: string;
  badgeColor?: string; // e.g. 'emerald', 'indigo', 'amber'
  values: Record<string, any>;
}

export interface AuditLogEntry {
  id: string;
  recordId: string;
  rowIdentifier?: string; // e.g. "INV-2026-001", customer name, or row number
  fieldKey: string;
  fieldName: string;
  oldValue: any;
  newValue: any;
  changedBy: string; // User who made the change
  timestamp: string;
  actionType: 'CREATE' | 'UPDATE' | 'DELETE' | 'BULK_DELETE' | 'CSV_IMPORT';
}

export interface SheetMetadata {
  auditLogs?: AuditLogEntry[];
  rowTemplates?: RowTemplate[];
  description?: string;
  lastEditedBy?: string;
  lastEditedAt?: string;
  [key: string]: any;
}

export interface SheetModel {
  id: string;
  slug: string;
  nameKuSorani: string;
  nameKuBadini: string;
  nameKuKurmanji: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  category: 'ERP' | 'CRM' | 'INVENTORY' | 'APPROVAL';
  isPublicSeo: boolean;
  fields: FieldDefinition[];
  records: SheetRecord[];
  metadata?: SheetMetadata;
  auditLogs?: AuditLogEntry[];
  rowTemplates?: RowTemplate[];
}

export interface BlockedIpEntry {
  id: string;
  ip: string;
  reason: string;
  attackCount: number;
  blockedAt: string;
  status: 'BLOCKED' | 'MONITORED' | 'WHITELISTED';
}

export interface WebhookConfig {
  id: string;
  name?: string;
  targetUrl: string;
  event: 'RECORD_CREATED' | 'RECORD_UPDATED' | 'ALL_CHANGES' | 'APPROVAL_NEEDED';
  platform: 'n8n' | 'Zapier' | 'Make' | 'Custom';
  sheetId?: string; // undefined or 'ALL' indicates all sheets
  isActive: boolean;
  secretToken?: string;
  lastTriggeredAt?: string;
  lastStatus?: 'SUCCESS' | 'FAILED' | 'PENDING';
}
