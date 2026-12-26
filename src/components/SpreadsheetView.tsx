import React, { useState, useEffect, useRef } from 'react';
import { 
  SheetModel, 
  Dialect, 
  FieldDefinition, 
  SheetRecord, 
  WebhookConfig, 
  AuditLogEntry, 
  RowTemplate, 
  FieldValidationRule 
} from '../types';
import { getFieldName, getUIText } from '../data/translations';
import { INITIAL_INVOICES, INITIAL_CUSTOMERS, INITIAL_INVENTORY, INITIAL_APPROVALS } from '../data/initialData';
import { ClientFormulaEngine } from '../lib/formulaEngine';
import { dispatchWebhooks } from '../lib/webhookDispatcher';
import { validateCellValue, exportSheetToCsv, exportSheetToJson } from '../lib/validationEngine';
import {
  parseCsvContent,
  autoMapCsvColumns,
  generateRecordsFromCsv,
  ParsedCsvData,
  ColumnMappingItem,
} from '../lib/csvImporter';
import { 
  Plus, 
  Trash2, 
  Search, 
  Download, 
  Upload, 
  FileSpreadsheet, 
  Check, 
  SlidersHorizontal, 
  ArrowUpDown, 
  ExternalLink, 
  Layers, 
  Calculator, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Sparkles, 
  X,
  History,
  User,
  ArrowLeft,
  Calendar,
  Activity,
  FileText,
  Filter,
  Bookmark,
  ShieldCheck,
  ChevronDown,
  Save,
  FileCode,
  Sparkle,
  QrCode,
  TrendingUp,
  RotateCcw
} from 'lucide-react';
import { QrRecordShareModal } from './QrRecordShareModal';
import { ColumnSparklinePopover } from './ColumnSparklinePopover';
import { RowDetailModal } from './RowDetailModal';

interface SpreadsheetViewProps {
  sheets: SheetModel[];
  activeSheetId: string;
  onSelectSheet: (sheetId: string) => void;
  onUpdateSheet: (updatedSheet: SheetModel) => void;
  onAddNewSheet: () => void;
  currentDialect: Dialect;
  exchangeRate: number;
  webhooks?: WebhookConfig[];
  onOpenPublicRecordView?: (url: string) => void;
}

const AUDIT_USERS = [
  'ئەحمەد سلێمان (Admin)',
  'سارا عەلی (ژمێریار / Accountant)',
  'کاروان مەحموود (فرۆشتن / Sales)',
  'هەڵگورد کەریم (بەڕێوەبەر / Manager)',
];

export const SpreadsheetView: React.FC<SpreadsheetViewProps> = ({
  sheets,
  activeSheetId,
  onSelectSheet,
  onUpdateSheet,
  onAddNewSheet,
  currentDialect,
  exchangeRate,
  webhooks,
  onOpenPublicRecordView,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordIds, setSelectedRecordIds] = useState<Set<string>>(new Set());
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<FieldDefinition['type']>('TEXT');
  const [newColFormula, setNewColFormula] = useState('');

  // CSV Import state
  const [importModalData, setImportModalData] = useState<ParsedCsvData | null>(null);
  const [columnMappings, setColumnMappings] = useState<ColumnMappingItem[]>([]);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Audit Log State
  const [currentUser, setCurrentUser] = useState<string>(AUDIT_USERS[0]);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditRowFocusId, setAuditRowFocusId] = useState<string | null>(null);
  const [auditFilterAction, setAuditFilterAction] = useState<string>('ALL');
  const [auditSearchQuery, setAuditSearchQuery] = useState('');

  // Row Templates State (قوالب الصفوف)
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [showCreateTemplateModal, setShowCreateTemplateModal] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDesc, setTemplateDesc] = useState('');
  const [templateBadgeColor, setTemplateBadgeColor] = useState<string>('indigo');
  const [templateValues, setTemplateValues] = useState<Record<string, any>>({});

  // Field Validation Modal State
  const [selectedFieldForValidation, setSelectedFieldForValidation] = useState<FieldDefinition | null>(null);
  const [valPattern, setValPattern] = useState('');
  const [valMin, setValMin] = useState<string>('');
  const [valMax, setValMax] = useState<string>('');
  const [valMinLength, setValMinLength] = useState<string>('');
  const [valMaxLength, setValMaxLength] = useState<string>('');
  const [valCustomMsg, setValCustomMsg] = useState('');

  // Export dropdown state
  const [showExportMenu, setShowExportMenu] = useState(false);

  // QR Code & Public Share Modal state
  const [showQrModal, setShowQrModal] = useState(false);
  const [selectedRecordForQr, setSelectedRecordForQr] = useState<SheetRecord | null>(null);

  const handleOpenQrModal = (row: SheetRecord) => {
    setSelectedRecordForQr(row);
    setShowQrModal(true);
  };

  // Row Detail & Version History Modal state (وردەکارییەکانی تۆمار و مێژووی وەشانەکان)
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<SheetRecord | null>(null);
  const [detailModalInitialTab, setDetailModalInitialTab] = useState<'details' | 'history'>('details');

  const handleOpenRowDetail = (row: SheetRecord, tab: 'details' | 'history' = 'details') => {
    setSelectedRecordForDetail(row);
    setDetailModalInitialTab(tab);
  };

  const currentSheet = sheets.find((s) => s.id === activeSheetId) || sheets[0];

  // Column Sparkline Analysis Popover State (Recharts)
  const [activeAnalyzeColumn, setActiveAnalyzeColumn] = useState<{
    field: FieldDefinition;
    position: { top: number; left: number };
  } | null>(null);

  const handleToggleAnalyzeColumn = (field: FieldDefinition, event: React.MouseEvent<HTMLButtonElement>) => {
    if (activeAnalyzeColumn?.field.id === field.id) {
      setActiveAnalyzeColumn(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setActiveAnalyzeColumn({
      field,
      position: {
        top: rect.bottom + 6,
        left: rect.left,
      },
    });
  };

  // Helper to check if a column represents numeric values
  const isNumericColumn = (col: FieldDefinition): boolean => {
    if (col.type === 'NUMBER' || col.type === 'CURRENCY_USD' || col.type === 'CURRENCY_IQD') {
      return true;
    }
    if (col.type === 'FORMULA') {
      return currentSheet.records.some((r) => {
        const val = r[col.key];
        if (typeof val === 'number') return true;
        if (val !== undefined && val !== null && val !== '') {
          return !isNaN(parseFloat(String(val).replace(/[^0-9.-]/g, '')));
        }
        return false;
      });
    }
    return false;
  };

  // Helper to get audit logs and row templates from sheet metadata
  const sheetAuditLogs: AuditLogEntry[] =
    currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
  const sheetRowTemplates: RowTemplate[] =
    currentSheet.rowTemplates || currentSheet.metadata?.rowTemplates || [];

  // Reset selected records when switching sheets
  useEffect(() => {
    setSelectedRecordIds(new Set());
  }, [activeSheetId]);

  // Quick helper to get customer names for Link & Load
  const customerSheet = sheets.find((s) => s.id === 'sheet_customers');
  const customerList = customerSheet?.records || [];

  // Update a single cell and trigger formula and Link & Load recalculation + Audit Log tracking
  const handleCellChange = (recordId: string, fieldKey: string, newValue: any) => {
    const targetRecord = currentSheet.records.find((r) => r.id === recordId);
    const oldValue = targetRecord ? targetRecord[fieldKey] : undefined;

    let updatedRecords = currentSheet.records.map((rec) => {
      if (rec.id !== recordId) return rec;

      const modRec = { ...rec, [fieldKey]: newValue };

      // Check if this field triggers Link & Load (e.g. customer_name selected)
      const fieldDef = currentSheet.fields.find((f) => f.key === fieldKey);
      if (fieldDef?.type === 'LINK_FIELD' && fieldDef.linkConfig) {
        const targetSheet = sheets.find((s) => s.id === fieldDef.linkConfig?.targetSheetId);
        if (targetSheet) {
          const matchedTarget = targetSheet.records.find(
            (tr) => tr[fieldDef.linkConfig!.sourceKey] === newValue
          );
          if (matchedTarget) {
            fieldDef.linkConfig.loadedFields.forEach((lf) => {
              modRec[lf.toFieldKey] = matchedTarget[lf.fromFieldKey];
            });
          }
        }
      }

      // Recalculate dynamic formulas & currency rates
      return ClientFormulaEngine.evaluateRecord(modRec, exchangeRate);
    });

    // Check if the value actually changed to create an audit log
    const hasChanged = String(oldValue ?? '') !== String(newValue ?? '');
    let updatedLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (hasChanged) {
      const fieldDef = currentSheet.fields.find((f) => f.key === fieldKey);
      const rowIdentifier = String(
        targetRecord?.inv_number ||
        targetRecord?.customer_name ||
        targetRecord?.item_name ||
        targetRecord?.sku ||
        `#${currentSheet.records.findIndex((r) => r.id === recordId) + 1}`
      );

      const logEntry: AuditLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        recordId,
        rowIdentifier,
        fieldKey,
        fieldName: fieldDef ? getFieldName(fieldDef, currentDialect) : fieldKey,
        oldValue: oldValue ?? '(بەتاڵ)',
        newValue: newValue ?? '(بەتاڵ)',
        changedBy: currentUser,
        timestamp: nowTimestamp,
        actionType: 'UPDATE',
      };

      updatedLogs = [logEntry, ...updatedLogs];
    }

    onUpdateSheet({
      ...currentSheet,
      records: updatedRecords,
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    });

    const updatedRec = updatedRecords.find((r) => r.id === recordId);
    if (updatedRec) {
      setSelectedRecordForDetail((prev) => (prev && prev.id === recordId ? updatedRec : prev));
      // Dispatch active webhooks for row update
      if (webhooks && webhooks.length > 0) {
        dispatchWebhooks(webhooks, 'RECORD_UPDATED', currentSheet, updatedRec);
      }
    }
  };

  // Restore a field value from an Audit Log entry in Version History (گەڕاندنەوەی نرخ لە مێژوو)
  const handleRestoreRowField = (
    recordId: string,
    fieldKey: string,
    targetValue: any,
    fromLogEntry: AuditLogEntry
  ) => {
    const targetRecord = currentSheet.records.find((r) => r.id === recordId);
    if (!targetRecord) return;
    const currentVal = targetRecord[fieldKey];

    let updatedRecords = currentSheet.records.map((rec) => {
      if (rec.id !== recordId) return rec;
      const modRec = { ...rec, [fieldKey]: targetValue };
      return ClientFormulaEngine.evaluateRecord(modRec, exchangeRate);
    });

    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const fieldDef = currentSheet.fields.find((f) => f.key === fieldKey);
    const rowIdentifier = String(
      targetRecord.inv_number ||
      targetRecord.customer_name ||
      targetRecord.item_name ||
      targetRecord.sku ||
      `#${currentSheet.records.findIndex((r) => r.id === recordId) + 1}`
    );

    const restoreLogEntry: AuditLogEntry = {
      id: `log_restore_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordId,
      rowIdentifier,
      fieldKey,
      fieldName: fieldDef ? getFieldName(fieldDef, currentDialect) : fieldKey,
      oldValue: currentVal ?? '(بەتاڵ)',
      newValue: targetValue ?? '(بەتاڵ)',
      changedBy: `${currentUser} (گەڕاندنەوە لە مێژوو)`,
      timestamp: nowTimestamp,
      actionType: 'UPDATE',
    };

    const currentLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const updatedLogs = [restoreLogEntry, ...currentLogs];

    const updatedSheetData: SheetModel = {
      ...currentSheet,
      records: updatedRecords,
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    };

    onUpdateSheet(updatedSheetData);

    const updatedRec = updatedRecords.find((r) => r.id === recordId);
    if (updatedRec) {
      setSelectedRecordForDetail(updatedRec);
      if (webhooks && webhooks.length > 0) {
        dispatchWebhooks(webhooks, 'RECORD_UPDATED', currentSheet, updatedRec);
      }
    }
  };

  // Add a new empty row with default values + Audit Log tracking
  const handleAddRow = () => {
    const newId = `rec_${Date.now()}`;
    const newRecord: SheetRecord = { id: newId };

    currentSheet.fields.forEach((f) => {
      if (f.key === 'inv_number') newRecord[f.key] = `INV-2026-00${currentSheet.records.length + 1}`;
      else if (f.key === 'req_id') newRecord[f.key] = `REQ-${100 + currentSheet.records.length}`;
      else if (f.key === 'sku') newRecord[f.key] = `SKU-NEW-${100 + currentSheet.records.length}`;
      else if (f.type === 'NUMBER' || f.type === 'CURRENCY_USD') newRecord[f.key] = 0;
      else if (f.type === 'DROPDOWN' && f.options?.length) newRecord[f.key] = f.options[0];
      else newRecord[f.key] = '';
    });

    const evaluated = ClientFormulaEngine.evaluateRecord(newRecord, exchangeRate);
    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const rowIdentifier = String(
      evaluated.inv_number || evaluated.customer_name || evaluated.item_name || evaluated.sku || `#${currentSheet.records.length + 1}`
    );

    const logEntry: AuditLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordId: newId,
      rowIdentifier,
      fieldKey: 'row',
      fieldName: 'دێڕی نوێ',
      oldValue: null,
      newValue: 'تۆمار کرا',
      changedBy: currentUser,
      timestamp: nowTimestamp,
      actionType: 'CREATE',
    };

    const existingLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const updatedLogs = [logEntry, ...existingLogs];

    onUpdateSheet({
      ...currentSheet,
      records: [...currentSheet.records, evaluated],
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    });

    // Dispatch active webhooks for row creation
    if (webhooks && webhooks.length > 0) {
      dispatchWebhooks(webhooks, 'RECORD_CREATED', currentSheet, evaluated);
    }
  };

  // Delete a single record + Audit Log tracking
  const handleDeleteRow = (recordId: string) => {
    if (selectedRecordIds.has(recordId)) {
      setSelectedRecordIds((prev) => {
        const next = new Set(prev);
        next.delete(recordId);
        return next;
      });
    }

    const recToDelete = currentSheet.records.find((r) => r.id === recordId);
    const rowIdent = String(
      recToDelete?.inv_number || recToDelete?.customer_name || recToDelete?.item_name || recToDelete?.sku || `#${recordId}`
    );
    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const logEntry: AuditLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordId,
      rowIdentifier: rowIdent,
      fieldKey: 'row',
      fieldName: 'سڕینەوەی دێڕ',
      oldValue: recToDelete ? rowIdent : '',
      newValue: 'سڕایەوە',
      changedBy: currentUser,
      timestamp: nowTimestamp,
      actionType: 'DELETE',
    };

    const existingLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const updatedLogs = [logEntry, ...existingLogs];

    onUpdateSheet({
      ...currentSheet,
      records: currentSheet.records.filter((r) => r.id !== recordId),
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    });
  };

  // Bulk delete selected records + Audit Log tracking
  const handleBulkDelete = () => {
    if (selectedRecordIds.size === 0) return;
    const remainingRecords = currentSheet.records.filter((r) => !selectedRecordIds.has(r.id));
    const deletedCount = selectedRecordIds.size;
    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const logEntry: AuditLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordId: 'bulk',
      rowIdentifier: `${deletedCount} دێڕی دیاریکراو`,
      fieldKey: 'bulk_rows',
      fieldName: 'سڕینەوەی بەکۆمەڵ',
      oldValue: `${deletedCount} تۆمار`,
      newValue: 'سڕانەوە',
      changedBy: currentUser,
      timestamp: nowTimestamp,
      actionType: 'BULK_DELETE',
    };

    const existingLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const updatedLogs = [logEntry, ...existingLogs];

    onUpdateSheet({
      ...currentSheet,
      records: remainingRecords,
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    });
    setSelectedRecordIds(new Set());
  };

  // Add row from an existing template (قوالب الصفوف)
  const handleAddRowFromTemplate = (template: RowTemplate) => {
    const newId = `rec_${Date.now()}`;
    const newRecord: SheetRecord = { id: newId };

    currentSheet.fields.forEach((f) => {
      if (template.values[f.key] !== undefined) {
        newRecord[f.key] = template.values[f.key];
      } else if (f.key === 'inv_number') {
        newRecord[f.key] = `INV-2026-00${currentSheet.records.length + 1}`;
      } else if (f.key === 'req_id') {
        newRecord[f.key] = `REQ-${100 + currentSheet.records.length}`;
      } else if (f.key === 'sku') {
        newRecord[f.key] = `SKU-NEW-${100 + currentSheet.records.length}`;
      } else if (f.type === 'NUMBER' || f.type === 'CURRENCY_USD') {
        newRecord[f.key] = 0;
      } else if (f.type === 'DROPDOWN' && f.options?.length) {
        newRecord[f.key] = f.options[0];
      } else {
        newRecord[f.key] = '';
      }
    });

    const evaluated = ClientFormulaEngine.evaluateRecord(newRecord, exchangeRate);
    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const rowIdentifier = String(
      evaluated.inv_number || evaluated.customer_name || evaluated.item_name || evaluated.sku || `#${currentSheet.records.length + 1}`
    );

    const logEntry: AuditLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordId: newId,
      rowIdentifier,
      fieldKey: 'template',
      fieldName: `قاڵب: ${template.name}`,
      oldValue: null,
      newValue: 'زیادکرا بە قاڵب',
      changedBy: currentUser,
      timestamp: nowTimestamp,
      actionType: 'CREATE',
    };

    const existingLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const updatedLogs = [logEntry, ...existingLogs];

    onUpdateSheet({
      ...currentSheet,
      records: [...currentSheet.records, evaluated],
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    });

    setShowTemplatePicker(false);
    setImportSuccessMsg(`تۆماری نوێ بە سەرکەوتوویی بە قاڵبی "${template.name}" زیادکرا (Row inserted from template)`);
    setTimeout(() => {
      setImportSuccessMsg(null);
    }, 4000);
  };

  // Open modal to create a fresh template from scratch
  const handleOpenCreateNewTemplate = () => {
    setTemplateName('');
    setTemplateDesc('');
    setTemplateBadgeColor('indigo');
    const initialValues: Record<string, any> = {};
    currentSheet.fields.forEach((f) => {
      if (f.type !== 'FORMULA') {
        if (f.type === 'DROPDOWN' && f.options?.length) {
          initialValues[f.key] = f.options[0];
        } else if (f.type === 'NUMBER' || f.type === 'CURRENCY_USD' || f.type === 'CURRENCY_IQD') {
          initialValues[f.key] = 0;
        } else {
          initialValues[f.key] = '';
        }
      }
    });
    setTemplateValues(initialValues);
    setShowCreateTemplateModal(true);
    setShowTemplatePicker(false);
  };

  // Pre-fill modal to save current row as a template
  const handleSaveRowAsTemplate = (row: SheetRecord) => {
    const defaultName = `قاڵب (${row.inv_number || row.item_name || row.customer_name || 'تایبەت'})`;
    const cleanValues: Record<string, any> = {};
    currentSheet.fields.forEach((f) => {
      if (row[f.key] !== undefined && f.type !== 'FORMULA') {
        cleanValues[f.key] = row[f.key];
      }
    });

    setTemplateName(defaultName);
    setTemplateDesc('قاڵبی پاشەکەوتکراو بۆ زوو پڕکردنەوەی دێڕەکان (Pre-fill row template)');
    setTemplateBadgeColor('indigo');
    setTemplateValues(cleanValues);
    setShowCreateTemplateModal(true);
  };

  // Submit new template
  const handleSaveTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) return;

    const newTemplate: RowTemplate = {
      id: `tpl_${Date.now()}`,
      name: templateName.trim(),
      description: templateDesc.trim(),
      badgeColor: templateBadgeColor || 'indigo',
      values: templateValues,
    };

    const currentTemplates = currentSheet.rowTemplates || currentSheet.metadata?.rowTemplates || [];
    const updatedTemplates = [...currentTemplates, newTemplate];

    onUpdateSheet({
      ...currentSheet,
      rowTemplates: updatedTemplates,
      metadata: {
        ...currentSheet.metadata,
        rowTemplates: updatedTemplates,
      },
    });

    setShowCreateTemplateModal(false);
    setTemplateName('');
    setTemplateDesc('');
    setTemplateValues({});
    setImportSuccessMsg(`قاڵبی "${newTemplate.name}" بە سەرکەوتوویی پاشەکەوتکرا (Template saved)`);
    setTimeout(() => {
      setImportSuccessMsg(null);
    }, 4000);
  };

  // Delete template
  const handleDeleteTemplate = (templateId: string) => {
    const currentTemplates = currentSheet.rowTemplates || currentSheet.metadata?.rowTemplates || [];
    const updatedTemplates = currentTemplates.filter((t) => t.id !== templateId);

    onUpdateSheet({
      ...currentSheet,
      rowTemplates: updatedTemplates,
      metadata: {
        ...currentSheet.metadata,
        rowTemplates: updatedTemplates,
      },
    });

    setImportSuccessMsg('قاڵبەکە سڕایەوە (Template deleted)');
    setTimeout(() => {
      setImportSuccessMsg(null);
    }, 3000);
  };

  // Open field validation configuration modal
  const handleOpenFieldValidation = (field: FieldDefinition) => {
    setSelectedFieldForValidation(field);
    setValPattern(field.validation?.pattern || '');
    setValMin(field.validation?.min !== undefined ? String(field.validation.min) : '');
    setValMax(field.validation?.max !== undefined ? String(field.validation.max) : '');
    setValMinLength(field.validation?.minLength !== undefined ? String(field.validation.minLength) : '');
    setValMaxLength(field.validation?.maxLength !== undefined ? String(field.validation.maxLength) : '');
    setValCustomMsg(field.validation?.customMessage || '');
  };

  // Save validation rules
  const handleSaveFieldValidation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFieldForValidation) return;

    const rule: FieldValidationRule = {};
    if (valPattern.trim()) rule.pattern = valPattern.trim();
    if (valMin !== '') rule.min = Number(valMin);
    if (valMax !== '') rule.max = Number(valMax);
    if (valMinLength !== '') rule.minLength = Number(valMinLength);
    if (valMaxLength !== '') rule.maxLength = Number(valMaxLength);
    if (valCustomMsg.trim()) rule.customMessage = valCustomMsg.trim();

    const hasAnyRule = Object.keys(rule).length > 0;

    const updatedFields = currentSheet.fields.map((f) =>
      f.id === selectedFieldForValidation.id
        ? { ...f, validation: hasAnyRule ? rule : undefined }
        : f
    );

    onUpdateSheet({
      ...currentSheet,
      fields: updatedFields,
    });

    setSelectedFieldForValidation(null);
  };

  // Toggle selection for a single row
  const handleToggleSelectRow = (recordId: string) => {
    setSelectedRecordIds((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) {
        next.delete(recordId);
      } else {
        next.add(recordId);
      }
      return next;
    });
  };

  // Add a new custom column
  const handleAddColumnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;

    const colKey = `col_${Date.now()}`;
    const newField: FieldDefinition = {
      id: `f_${colKey}`,
      key: colKey,
      nameKuSorani: newColName,
      nameKuBadini: newColName,
      nameKuKurmanji: newColName,
      nameAr: newColName,
      nameEn: newColName,
      type: newColType,
      formula: newColFormula || undefined,
    };

    onUpdateSheet({
      ...currentSheet,
      fields: [...currentSheet.fields, newField],
    });

    setNewColName('');
    setNewColFormula('');
    setShowAddColumnModal(false);
  };

  // Export current table to CSV
  const handleExportCsv = () => {
    const headers = currentSheet.fields.map((f) => getFieldName(f, currentDialect));
    const rows = currentSheet.records.map((r) =>
      currentSheet.fields.map((f) => `"${r[f.key] ?? ''}"`).join(',')
    );
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentSheet.slug}_export.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Handle CSV file selection and trigger auto-mapping
  const handleCsvFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const parsed = parseCsvContent(text, file.name);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        alert('فایلی CSV بەتاڵە یان ستوونی تێدا نییە.');
        return;
      }

      const initialMappings = autoMapCsvColumns(parsed.headers, currentSheet.fields);
      setColumnMappings(initialMappings);
      setImportModalData(parsed);
      setImportMode('append');
    };
    reader.readAsText(file, 'UTF-8');

    // Reset input so same file can be chosen again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Modify individual column mapping
  const handleMappingChange = (csvIndex: number, newTargetKey: string) => {
    setColumnMappings((prev) =>
      prev.map((item) =>
        item.csvIndex === csvIndex
          ? {
              ...item,
              targetFieldKey: newTargetKey,
              confidence: newTargetKey ? 'EXACT' : 'NONE',
            }
          : item
      )
    );
  };

  // Finalize import and update records
  const handleExecuteImport = () => {
    if (!importModalData) return;

    const newRecords = generateRecordsFromCsv(
      importModalData.rows,
      columnMappings,
      currentSheet,
      exchangeRate
    );

    const updatedRecords =
      importMode === 'replace'
        ? newRecords
        : [...currentSheet.records, ...newRecords];

    const count = newRecords.length;
    const nowTimestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const logEntry: AuditLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordId: 'csv_import',
      rowIdentifier: `${count} تۆماری هاوردەکراو`,
      fieldKey: 'all',
      fieldName: 'هاوردەکردنی CSV',
      oldValue: `${currentSheet.records.length} تۆمار`,
      newValue: `${updatedRecords.length} تۆمار (${importMode === 'replace' ? 'جێگرتنەوە' : 'زیادکردن'})`,
      changedBy: currentUser,
      timestamp: nowTimestamp,
      actionType: 'CSV_IMPORT',
    };

    const existingLogs = currentSheet.metadata?.auditLogs || currentSheet.auditLogs || [];
    const updatedLogs = [logEntry, ...existingLogs];

    onUpdateSheet({
      ...currentSheet,
      records: updatedRecords,
      metadata: {
        ...currentSheet.metadata,
        auditLogs: updatedLogs,
        lastEditedBy: currentUser,
        lastEditedAt: nowTimestamp,
      },
      auditLogs: updatedLogs,
    });

    setImportSuccessMsg(
      `${count} تۆمار بە سەرکەوتوویی هاوردەکران بۆ خشتەی "${getFieldName(currentSheet, currentDialect)}"`
    );
    setTimeout(() => {
      setImportSuccessMsg(null);
    }, 4500);

    setImportModalData(null);
  };

  // Filter records based on search query
  const filteredRecords = currentSheet.records.filter((r) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return Object.values(r).some((val) =>
      String(val).toLowerCase().includes(query)
    );
  });

  // Calculate totals for currency columns
  const sumTotalUsd = filteredRecords.reduce((acc, r) => acc + (Number(r.total_usd) || Number(r.price_usd) || 0), 0);
  const sumTotalIqd = filteredRecords.reduce((acc, r) => acc + (Number(r.total_iqd) || 0), 0);

  // Master selection helpers
  const isAllSelected = filteredRecords.length > 0 && filteredRecords.every((r) => selectedRecordIds.has(r.id));
  const isSomeSelected = filteredRecords.some((r) => selectedRecordIds.has(r.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (filteredRecords.length === 0) return;
    if (isAllSelected) {
      setSelectedRecordIds((prev) => {
        const next = new Set(prev);
        filteredRecords.forEach((r) => next.delete(r.id));
        return next;
      });
    } else {
      setSelectedRecordIds((prev) => {
        const next = new Set(prev);
        filteredRecords.forEach((r) => next.add(r.id));
        return next;
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Sheets Navigation Bar (Tabs) */}
      <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1 border-b border-slate-800">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {sheets.map((sheet) => {
            const isActive = sheet.id === currentSheet.id;
            return (
              <button
                key={sheet.id}
                onClick={() => onSelectSheet(sheet.id)}
                className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-slate-800 text-indigo-400 border border-indigo-500/40 shadow-sm'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <span>{getFieldName(sheet, currentDialect)}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-950/60 text-slate-400 font-mono">
                  {sheet.records.length}
                </span>
              </button>
            );
          })}

          <button
            onClick={onAddNewSheet}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/40 rounded-xl border border-dashed border-indigo-500/40 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>خشتەی نوێ</span>
          </button>
        </div>

        {/* Action Buttons: Add Record, Row Templates, Audit Log, Add Column, CSV Import, Export */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleAddRow}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm shadow-emerald-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{getUIText('addRow', currentDialect)}</span>
          </button>

          {/* Row Templates Button (قوالب الصفوف) */}
          <button
            onClick={() => setShowTemplatePicker(!showTemplatePicker)}
            title="قوالب الصفوف (Row Templates) - ملء تلقائي للضرائب والحالات الافتراضية"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              showTemplatePicker
                ? 'bg-amber-600 text-white border-amber-500 shadow-md shadow-amber-600/30'
                : 'bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 border-slate-700'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
            <span>قوالب الصفوف</span>
            {sheetRowTemplates.length > 0 && (
              <span className="text-[10px] bg-amber-500/20 text-amber-300 font-mono font-bold px-1.5 py-0.2 rounded-full border border-amber-500/30">
                {sheetRowTemplates.length}
              </span>
            )}
          </button>

          {/* Audit Log Button */}
          <button
            onClick={() => setShowAuditModal(true)}
            title="سجل التدقيق والتتبع (Audit Log) - تتبع التعديلات والمستخدمين"
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden md:inline">مێژوو (Audit)</span>
            {sheetAuditLogs.length > 0 && (
              <span className="text-[10px] bg-slate-900 text-slate-400 font-mono px-1.5 py-0.2 rounded-full border border-slate-800">
                {sheetAuditLogs.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setShowAddColumnModal(true)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">{getUIText('addColumn', currentDialect)}</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleCsvFileSelect}
            accept=".csv,text/csv"
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            title="هاوردەکردنی داتا لە فایلی CSV بە هاوتاکردنی خۆکاری ستوونەکان (Import CSV)"
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 border border-slate-700 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-sm"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">هاوردەکردنی CSV</span>
          </button>

          {/* Export Dropdown (CSV / JSON) */}
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              title="تصدير البيانات (Export CSV / JSON)"
              className="flex items-center gap-1 p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            {showExportMenu && (
              <div className="absolute left-0 sm:right-0 mt-1.5 w-44 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl py-1.5 z-30 space-y-1">
                <button
                  onClick={() => {
                    exportSheetToCsv(currentSheet, currentDialect);
                    setShowExportMenu(false);
                  }}
                  className="w-full text-right px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تصدير CSV</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">.csv</span>
                </button>
                <button
                  onClick={() => {
                    exportSheetToJson(currentSheet);
                    setShowExportMenu(false);
                  }}
                  className="w-full text-right px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                    <span>تصدير JSON</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">.json</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Import Success Banner */}
      {importSuccessMsg && (
        <div className="flex items-center justify-between gap-3 bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 p-3 px-4 rounded-2xl shadow-lg animate-in fade-in slide-in-from-top-2 duration-200 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{importSuccessMsg}</span>
          </div>
          <button
            onClick={() => setImportSuccessMsg(null)}
            className="text-emerald-400 hover:text-emerald-200 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Statistics Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-500 absolute top-2.5 right-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="گەڕان لەناو فاکتۆرەکان، کڕیاران و نرخ..."
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pr-9 pl-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Summary Badges */}
        <div className="flex items-center gap-4 text-xs font-mono">
          {sumTotalUsd > 0 && (
            <div className="text-slate-400">
              کۆی دۆلار:{' '}
              <span className="font-bold text-emerald-400">
                ${sumTotalUsd.toLocaleString()}
              </span>
            </div>
          )}
          {sumTotalIqd > 0 && (
            <div className="text-slate-400">
              کۆی دینار:{' '}
              <span className="font-bold text-amber-300">
                {sumTotalIqd.toLocaleString()} د.ع
              </span>
            </div>
          )}
          <div className="text-slate-500">
            {filteredRecords.length} تۆمار
          </div>
        </div>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedRecordIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-indigo-950/90 via-slate-900 to-indigo-950/90 border border-indigo-500/50 p-3 px-4 rounded-2xl shadow-xl shadow-indigo-950/40">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-sm">
              {selectedRecordIds.size}
            </span>
            <div className="text-xs">
              <span className="font-bold text-white">
                {selectedRecordIds.size} تۆمار دیاریکراوە
              </span>
              <span className="text-slate-400 mr-2 text-[11px] hidden sm:inline">
                (لە کۆی {filteredRecords.length} تۆمار)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkDelete}
              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-md shadow-red-600/30 transition-all cursor-pointer"
              title="سڕینەوەی هەموو تۆمارە دیاریکراوەکان"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>سڕینەوەی دیاریکراوەکان ({selectedRecordIds.size})</span>
            </button>

            <button
              onClick={() => setSelectedRecordIds(new Set())}
              className="flex items-center gap-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer"
              title="لابردنی دیاریکردن"
            >
              <X className="w-3.5 h-3.5" />
              <span>لابردن</span>
            </button>
          </div>
        </div>
      )}

      {/* Interactive Spreadsheet Grid Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-right border-collapse select-text">
            <thead className="sticky top-0 z-20 bg-slate-950/95 backdrop-blur-sm border-b border-slate-800 text-slate-300 text-xs font-bold">
              <tr>
                <th className="p-3 w-10 text-center border-l border-slate-800/80">
                  <input
                    type="checkbox"
                    aria-label="دیاریکردنی هەموو تۆمارەکان"
                    className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-950 accent-indigo-500 cursor-pointer"
                    checked={isAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isSomeSelected;
                    }}
                    onChange={handleToggleSelectAll}
                  />
                </th>
                <th className="p-3 w-12 text-center border-l border-slate-800/80 text-slate-500 font-mono">
                  #
                </th>
                {currentSheet.fields.map((col) => {
                  const isNumeric = isNumericColumn(col);
                  const isAnalyzing = activeAnalyzeColumn?.field.id === col.id;
                  return (
                    <th
                      key={col.id}
                      className="p-3 border-l border-slate-800/80 min-w-[180px] whitespace-nowrap"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span>{getFieldName(col, currentDialect)}</span>
                          <button
                            onClick={() => handleOpenFieldValidation(col)}
                            title={col.validation ? 'یاسای پشکنین چالاکە (Validation Active)' : 'دانانی یاسای پشکنین (Set Validation Rule)'}
                            className={`p-0.5 rounded hover:bg-slate-800 transition-colors cursor-pointer ${
                              col.validation ? 'text-indigo-400' : 'text-slate-600 hover:text-slate-400'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          {isNumeric && (
                            <button
                              onClick={(e) => handleToggleAnalyzeColumn(col, e)}
                              title="Analyze column values (Sparkline chart)"
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                                isAnalyzing
                                  ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400'
                                  : 'bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 hover:text-indigo-300 border border-indigo-500/30'
                              }`}
                            >
                              <TrendingUp className="w-3 h-3" />
                              <span>Analyze</span>
                            </button>
                          )}
                          <span className="text-[10px] font-mono font-normal text-slate-500 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                            {col.type === 'CURRENCY_USD'
                              ? '$'
                              : col.type === 'CURRENCY_IQD'
                              ? 'IQD'
                              : col.type === 'FORMULA'
                              ? 'fx'
                              : col.type === 'LINK_FIELD'
                              ? '🔗'
                              : col.type}
                          </span>
                        </div>
                      </div>
                    </th>
                  );
                })}
                <th className="p-3 w-36 text-center text-slate-500 whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1">
                    <History className="w-3 h-3 text-indigo-400" />
                    <span>کردار (مێژوو/وردەکاری)</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {filteredRecords.map((row, index) => {
                const isSelected = selectedRecordIds.has(row.id);
                return (
                  <tr
                    key={row.id}
                    className={`transition-colors group ${
                      isSelected
                        ? 'bg-indigo-950/40 hover:bg-indigo-900/50'
                        : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="p-2.5 text-center border-l border-slate-800/60">
                      <input
                        type="checkbox"
                        aria-label={`دیاریکردنی تۆماری ${index + 1}`}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-950 accent-indigo-500 cursor-pointer"
                        checked={isSelected}
                        onChange={() => handleToggleSelectRow(row.id)}
                      />
                    </td>
                    <td className="p-2.5 text-center text-slate-500 font-mono border-l border-slate-800/60">
                      <button
                        onClick={() => handleOpenRowDetail(row, 'details')}
                        className="hover:text-indigo-400 hover:underline cursor-pointer font-bold transition-colors"
                        title="بینینی وردەکاری و مێژووی وەشانەکانی ئەم تۆمارە (View Row Details & Version History)"
                      >
                        {index + 1}
                      </button>
                    </td>

                  {currentSheet.fields.map((col) => {
                    const cellVal = row[col.key];

                    // Render Formula or Calculated Cells
                    if (col.type === 'FORMULA') {
                      return (
                        <td
                          key={col.id}
                          className="p-2 border-l border-slate-800/60 bg-slate-950/30 font-mono font-semibold"
                        >
                          <div className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800/60 text-slate-100 flex items-center justify-between">
                            <span>
                              {col.key.includes('iqd')
                                ? `${Number(cellVal || 0).toLocaleString()} د.ع`
                                : `$${Number(cellVal || 0).toLocaleString()}`}
                            </span>
                            <Calculator className="w-3 h-3 text-indigo-400 opacity-60" />
                          </div>
                        </td>
                      );
                    }

                    // Render Link & Load Field (e.g. Customer Select Dropdown)
                    if (col.type === 'LINK_FIELD' && customerList.length > 0) {
                      return (
                        <td key={col.id} className="p-2 border-l border-slate-800/60">
                          <select
                            value={cellVal ?? ''}
                            onChange={(e) => handleCellChange(row.id, col.key, e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-indigo-300 font-medium focus:ring-1 focus:ring-indigo-500 outline-none"
                          >
                            <option value="">-- کڕیار دیاریبکە --</option>
                            {customerList.map((c) => (
                              <option key={c.id} value={c.customer_name}>
                                {c.customer_name} ({c.city})
                              </option>
                            ))}
                          </select>
                        </td>
                      );
                    }

                    // Render Dropdown Field
                    if (col.type === 'DROPDOWN' && col.options) {
                      const isApproved = String(cellVal).includes('پەسەند') || String(cellVal).includes('Paid') || String(cellVal).includes('چالاک') || String(cellVal).includes('Approved');
                      const isPending = String(cellVal).includes('چاوەڕوان') || String(cellVal).includes('Pending') || String(cellVal).includes('نیوە');
                      const isRejected = String(cellVal).includes('ڕەت') || String(cellVal).includes('Rejected') || String(cellVal).includes('قەرز');

                      return (
                        <td key={col.id} className="p-2 border-l border-slate-800/60">
                          <select
                            value={cellVal ?? ''}
                            onChange={(e) => handleCellChange(row.id, col.key, e.target.value)}
                            className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold border outline-none cursor-pointer ${
                              isApproved
                                ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/40'
                                : isPending
                                ? 'bg-amber-950/40 text-amber-300 border-amber-500/40'
                                : isRejected
                                ? 'bg-rose-950/40 text-rose-300 border-rose-500/40'
                                : 'bg-slate-950 text-slate-200 border-slate-700'
                            }`}
                          >
                            {col.options.map((opt) => (
                              <option key={opt} value={opt} className="bg-slate-900 text-white">
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                      );
                    }

                    // Render Editable Number or Currency
                    if (col.type === 'NUMBER' || col.type === 'CURRENCY_USD' || col.type === 'CURRENCY_IQD') {
                      return (
                        <td key={col.id} className="p-2 border-l border-slate-800/60">
                          <div className="relative flex items-center">
                            <input
                              type="number"
                              value={cellVal ?? ''}
                              onChange={(e) => handleCellChange(row.id, col.key, e.target.value)}
                              className="w-full bg-transparent font-mono rounded-lg px-2.5 py-1.5 hover:bg-slate-950 focus:bg-slate-950 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-100 transition-colors"
                            />
                            {col.type === 'CURRENCY_USD' && (
                              <span className="text-slate-500 text-[10px] font-mono mr-1 select-none">
                                $
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    }

                    // Render Standard Text or Date
                    return (
                      <td key={col.id} className="p-2 border-l border-slate-800/60">
                        <input
                          type={col.type === 'DATE' ? 'date' : 'text'}
                          value={cellVal ?? ''}
                          onChange={(e) => handleCellChange(row.id, col.key, e.target.value)}
                          className="w-full bg-transparent rounded-lg px-2.5 py-1.5 hover:bg-slate-950 focus:bg-slate-950 focus:ring-1 focus:ring-indigo-500 outline-none text-slate-200 transition-colors"
                        />
                      </td>
                    );
                  })}

                  {/* Row Actions: Detail View, Version History, QR Code Public Share, Save as Template & Delete */}
                  <td className="p-2 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      {/* Row Detail View Button */}
                      <button
                        onClick={() => handleOpenRowDetail(row, 'details')}
                        className="p-1.5 text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-all cursor-pointer opacity-75 group-hover:opacity-100"
                        title="وردەکارییەکانی تۆمار (Record Details & Editor) - وردەکاریی تەواو"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>

                      {/* Version History Button with badge if audit logs exist */}
                      {(() => {
                        const historyCount = sheetAuditLogs.filter((l) => l.recordId === row.id).length;
                        return (
                          <button
                            onClick={() => handleOpenRowDetail(row, 'history')}
                            className="relative p-1.5 text-slate-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-all cursor-pointer opacity-75 group-hover:opacity-100"
                            title={`مێژووی وەشانەکان و گەڕاندنەوە (Version History & Restore) ${
                              historyCount > 0 ? `(${historyCount} وەشان)` : ''
                            }`}
                          >
                            <History className="w-3.5 h-3.5" />
                            {historyCount > 0 && (
                              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-slate-900" />
                            )}
                          </button>
                        );
                      })()}

                      {/* QR Code Public Share */}
                      <button
                        onClick={() => handleOpenQrModal(row)}
                        className="p-1.5 text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-all cursor-pointer opacity-70 group-hover:opacity-100"
                        title="ڕەمزی QR و هاوبەشکردنی گشتی (Generate QR & Public Share) - رمز QR والمشاركة العامة"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>

                      {/* Bookmark as Template */}
                      <button
                        onClick={() => handleSaveRowAsTemplate(row)}
                        className="p-1.5 text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-all cursor-pointer opacity-70 group-hover:opacity-100"
                        title="حفظ هذا الصف كقالب (Save Row as Template) - پاشەکەوتکردن وەک قاڵب"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => handleDeleteRow(row.id)}
                        className="opacity-50 group-hover:opacity-100 p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                        title="سڕینەوەی ئەم تۆمارە"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Column Modal */}
      {showAddColumnModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-indigo-400" />
              <span>زیادکردنی ستوونی نوێ بەبێ کۆدنوسین</span>
            </h3>

            <form onSubmit={handleAddColumnSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  ناوی ستوون:
                </label>
                <input
                  type="text"
                  required
                  placeholder="بۆ نموونە: ناونیشانی کڕیار، نرخی داشکاندن..."
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  جۆری خانە (Data Type):
                </label>
                <select
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="TEXT">دەق (Text)</option>
                  <option value="NUMBER">ژمارە (Number)</option>
                  <option value="CURRENCY_USD">دراو بە دۆلار ($ USD)</option>
                  <option value="CURRENCY_IQD">دراو بە دیناری عێراقی (IQD)</option>
                  <option value="FORMULA">فۆرمولا و حیسابات (Formula)</option>
                  <option value="DATE">بەروار (Date)</option>
                </select>
              </div>

              {newColType === 'FORMULA' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    دەربڕینی فۆرمولا (نموونە: =price_usd * qty):
                  </label>
                  <input
                    type="text"
                    placeholder="=unit_price_usd * qty"
                    value={newColFormula}
                    onChange={(e) => setNewColFormula(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-emerald-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddColumnModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white"
                >
                  پاشگەزبوونەوە
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30"
                >
                  + دروستکردنی ستوون
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import & Automatic Column Mapping Modal */}
      {importModalData && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 w-full max-w-2xl shadow-2xl space-y-5 my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm mb-1">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>هاوردەکردنی داتا لە فایلی CSV (CSV Import & Auto-Mapping)</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  فایلی <code className="text-emerald-400 font-mono font-semibold bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-800/40">{importModalData.fileName}</code> خوێندرایەوە. ستوونەکان بە شێوەیەکی زیرەکانە هاوتاکران بە خشتەی <strong className="text-white">{getFieldName(currentSheet, currentDialect)}</strong>.
                </p>
              </div>
              <button
                onClick={() => setImportModalData(null)}
                className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Statistics badges */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                تۆمارە دۆزراوەکان: <strong className="text-emerald-400 font-mono">{importModalData.rows.length}</strong>
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                ستوونەکانی فایلەکە: <strong className="text-indigo-400 font-mono">{importModalData.headers.length}</strong>
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                خشتەی مەبەست: <strong className="text-white">{getFieldName(currentSheet, currentDialect)}</strong>
              </span>
            </div>

            {/* Scrollable Column Mapping Table */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                <span>هاوتاکردنی ستوونەکان (Automatic Column Mapping):</span>
                <span className="text-[11px] font-normal text-slate-500">دەتوانیت هەر ستوونێک دەستکاری بکەیت</span>
              </div>

              <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/50">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold">
                    <tr>
                      <th className="p-3">ستوونی CSV (لە فایلەکە)</th>
                      <th className="p-3 text-center">دۆخی هاوتایی</th>
                      <th className="p-3">بەستنەوە بە ستوونی خشتە</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {columnMappings.map((mapItem) => (
                      <tr key={mapItem.csvIndex} className="hover:bg-slate-800/30 transition-colors">
                        <td className="p-3 font-medium text-slate-200">
                          <div className="font-mono text-emerald-400">{mapItem.csvHeader}</div>
                          {importModalData.rows[0]?.[mapItem.csvIndex] !== undefined && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[180px] mt-0.5">
                              نموونە: "{importModalData.rows[0][mapItem.csvIndex]}"
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          {mapItem.confidence === 'EXACT' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                              <Check className="w-3 h-3" /> هاوتای تەواو
                            </span>
                          )}
                          {mapItem.confidence === 'HIGH' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 text-[10px] font-bold border border-indigo-500/30">
                              <Check className="w-3 h-3" /> هاوتای بەهێز
                            </span>
                          )}
                          {mapItem.confidence === 'FUZZY' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-bold border border-amber-500/30">
                              هاوتای نزیک
                            </span>
                          )}
                          {mapItem.confidence === 'NONE' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] border border-slate-700">
                              فەرامۆشکراو
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <select
                            value={mapItem.targetFieldKey}
                            onChange={(e) => handleMappingChange(mapItem.csvIndex, e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 outline-none cursor-pointer"
                          >
                            <option value="">-- فەرامۆشکردن (Ignore / Skip) --</option>
                            {currentSheet.fields.map((field) => (
                              <option key={field.key} value={field.key}>
                                {getFieldName(field, currentDialect)} ({field.key}) [{field.type}]
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Data Preview */}
              {importModalData.rows.length > 0 && (
                <div className="pt-1">
                  <div className="text-[11px] font-semibold text-slate-400 mb-1">
                    پێشبینینی سەرەتای داتاکان (سەرەتای ٢ تۆمار):
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 overflow-x-auto text-[11px] font-mono text-slate-300">
                    <div className="text-slate-500 mb-1 border-b border-slate-800 pb-1">
                      {importModalData.headers.join(' | ')}
                    </div>
                    {importModalData.rows.slice(0, 2).map((r, i) => (
                      <div key={i} className="truncate text-slate-300 py-0.5">
                        {r.join(' | ')}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Import Mode Selector */}
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-300">شێوازی هاوردەکردن بۆ خشتەکە:</div>
                <div className="flex flex-col sm:flex-row gap-3 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                    <input
                      type="radio"
                      name="importMode"
                      value="append"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                      className="accent-emerald-500 cursor-pointer"
                    />
                    <span>زیادکردن بۆ سەر تۆمارە هەبووەکان ({currentSheet.records.length} تۆمار)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-slate-200">
                    <input
                      type="radio"
                      name="importMode"
                      value="replace"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="accent-red-500 cursor-pointer"
                    />
                    <span>جێگرتنەوەی تەواوی خشتەکە (سڕینەوەی پێشووەکان)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setImportModalData(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                پاشگەزبوونەوە
              </button>
              <button
                type="button"
                onClick={handleExecuteImport}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>هاوردەکردنی {importModalData.rows.length} تۆمار</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Row Templates Picker & Manager Modal (قوالب الصفوف) */}
      {showTemplatePicker && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 w-full max-w-2xl shadow-2xl space-y-5 my-8 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-1">
                  <Bookmark className="w-4 h-4" />
                  <span>قوالب الصفوف الجاهزة (Row Templates / قاڵبەکانی دێڕ)</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  تسمح لك القوالب بملء الحقول مسبقاً (مثل نسب الضرائب الافتراضية، علامات الحالة الشائعة، أو العملاء والأسعار) لإدخال البيانات بشكل فوري وبسرعة فائقة.
                </p>
              </div>
              <button
                onClick={() => setShowTemplatePicker(false)}
                className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Actions top bar */}
            <div className="flex items-center justify-between gap-3 bg-slate-950/60 p-3 rounded-2xl border border-slate-800">
              <span className="text-xs text-slate-300 font-medium">
                القوالب المتاحة لورقة <strong className="text-white">"{getFieldName(currentSheet, currentDialect)}"</strong>:
                <span className="mr-2 font-mono text-amber-400 font-bold">({sheetRowTemplates.length})</span>
              </span>
              <button
                onClick={handleOpenCreateNewTemplate}
                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ إنشاء قالب جديد (New Template)</span>
              </button>
            </div>

            {/* Templates List */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {sheetRowTemplates.length === 0 ? (
                <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 space-y-3">
                  <Bookmark className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-xs font-semibold text-slate-300">
                    لا توجد قوالب صفوف محفوظة لهذه الورقة حتى الآن
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                    يمكنك حفظ أي صف حالي كقالب بالضغط على أيقونة الإشارة المرجعية 🔖 في عمود الإجراءات بالجدول، أو الضغط على "إنشاء قالب جديد" أعلاه.
                  </p>
                  <button
                    onClick={handleOpenCreateNewTemplate}
                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إنشاء أول قالب الآن</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sheetRowTemplates.map((tpl) => {
                    const badgeColorClass =
                      tpl.badgeColor === 'emerald'
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                        : tpl.badgeColor === 'amber'
                        ? 'border-amber-500/40 bg-amber-950/30 text-amber-300'
                        : tpl.badgeColor === 'rose'
                        ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                        : tpl.badgeColor === 'cyan'
                        ? 'border-cyan-500/40 bg-cyan-950/30 text-cyan-300'
                        : tpl.badgeColor === 'purple'
                        ? 'border-purple-500/40 bg-purple-950/30 text-purple-300'
                        : 'border-indigo-500/40 bg-indigo-950/30 text-indigo-300';

                    return (
                      <div
                        key={tpl.id}
                        className="bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between space-y-3 transition-all group"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${badgeColorClass}`}>
                              {tpl.name}
                            </span>
                            <button
                              onClick={() => handleDeleteTemplate(tpl.id)}
                              className="text-slate-500 hover:text-red-400 p-1 rounded-lg hover:bg-red-500/10 transition-colors cursor-pointer opacity-70 group-hover:opacity-100"
                              title="حذف القالب"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {tpl.description && (
                            <p className="text-[11px] text-slate-400 line-clamp-2">
                              {tpl.description}
                            </p>
                          )}

                          {/* Pre-filled fields summary chips */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {Object.entries(tpl.values)
                              .filter(([_, v]) => v !== undefined && v !== '')
                              .slice(0, 5)
                              .map(([k, v]) => {
                                const fieldDef = currentSheet.fields.find((f) => f.key === k);
                                const label = fieldDef ? getFieldName(fieldDef, currentDialect) : k;
                                return (
                                  <span
                                    key={k}
                                    className="text-[10px] bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md text-slate-300 font-mono"
                                  >
                                    <span className="text-slate-500">{label}:</span>{' '}
                                    <strong className="text-slate-200">{String(v)}</strong>
                                  </span>
                                );
                              })}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-900 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-500 font-mono">
                            {Object.keys(tpl.values).length} حقول محددة
                          </span>
                          <button
                            onClick={() => handleAddRowFromTemplate(tpl)}
                            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>تطبيق وإضافة صف (Apply)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end pt-3 border-t border-slate-800">
              <button
                onClick={() => setShowTemplatePicker(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                إغلاق (Close)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Save / Create Row Template Modal (حفظ قالب صف) */}
      {showCreateTemplateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 w-full max-w-xl shadow-2xl space-y-4 my-8 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-amber-400" />
                  <span>حفظ قالب صف جديد (Save Row Template)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  حدد القيم الافتراضية مثل نسبة الضريبة أو الحالة الشائعة أو الأسعار لتسريع إدخال البيانات لاحقاً.
                </p>
              </div>
              <button
                onClick={() => setShowCreateTemplateModal(false)}
                className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTemplateSubmit} className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* Template Name & Color */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    اسم القالب (Template Name) *:
                  </label>
                  <input
                    type="text"
                    required
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="مثال: فاتورة نقدية مع ضريبة 5%، أو عميل VIP..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    الوصف أو الملاحظات (Description):
                  </label>
                  <input
                    type="text"
                    value={templateDesc}
                    onChange={(e) => setTemplateDesc(e.target.value)}
                    placeholder="مثال: ملء تلقائي لحالة الدفع المعتمدة والضريبة الافتراضية"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    لون الشارة (Badge Color):
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'indigo', label: 'أزرق / نیلی', bg: 'bg-indigo-600' },
                      { id: 'emerald', label: 'أخضر / سەوز', bg: 'bg-emerald-600' },
                      { id: 'amber', label: 'كهرماني / زەرد', bg: 'bg-amber-600' },
                      { id: 'rose', label: 'وردي / سوور', bg: 'bg-rose-600' },
                      { id: 'cyan', label: 'سماوي / شین', bg: 'bg-cyan-600' },
                      { id: 'purple', label: 'بنفسجي / مۆر', bg: 'bg-purple-600' },
                    ].map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setTemplateBadgeColor(col.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all cursor-pointer border ${
                          templateBadgeColor === col.id
                            ? 'border-white text-white shadow-sm'
                            : 'border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${col.bg}`} />
                        <span>{col.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pre-filled fields list */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-slate-200 flex items-center justify-between">
                  <span>الحقول والقيم المحددة مسبقاً (Pre-filled Fields):</span>
                  <span className="text-[10px] font-normal text-slate-500">الحقول الفارغة ستبقى على قيمتها الافتراضية</span>
                </div>

                <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/60 divide-y divide-slate-800/80">
                  {currentSheet.fields
                    .filter((f) => f.type !== 'FORMULA')
                    .map((field) => {
                      const curVal = templateValues[field.key] ?? '';
                      return (
                        <div key={field.id} className="p-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-[140px]">
                            <span className="font-semibold text-slate-300">
                              {getFieldName(field, currentDialect)}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono block">
                              ({field.key}) [{field.type}]
                            </span>
                          </div>

                          <div className="flex-1 max-w-xs">
                            {field.type === 'DROPDOWN' && field.options ? (
                              <select
                                value={curVal}
                                onChange={(e) =>
                                  setTemplateValues((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.value,
                                  }))
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                              >
                                <option value="">-- بدون قيمة مسبقة (Default) --</option>
                                {field.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : field.type === 'NUMBER' || field.type === 'CURRENCY_USD' || field.type === 'CURRENCY_IQD' ? (
                              <input
                                type="number"
                                value={curVal}
                                onChange={(e) =>
                                  setTemplateValues((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.value === '' ? '' : Number(e.target.value),
                                  }))
                                }
                                placeholder="القيمة الافتراضية (مثل: 5%، 150$...)"
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                              />
                            ) : field.type === 'DATE' ? (
                              <input
                                type="date"
                                value={curVal}
                                onChange={(e) =>
                                  setTemplateValues((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.value,
                                  }))
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            ) : (
                              <input
                                type="text"
                                value={curVal}
                                onChange={(e) =>
                                  setTemplateValues((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.value,
                                  }))
                                }
                                placeholder="نص افتراضي..."
                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Submit buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateTemplateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  إلغاء (Cancel)
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ القالب (Save Template)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Audit Log Modal (سجل التدقيق والتتبع) */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 w-full max-w-3xl shadow-2xl space-y-4 my-8 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm mb-1">
                  <History className="w-4 h-4" />
                  <span>سجل التدقيق والتتبع (Audit Log / مێژووی دەستکارییەکان)</span>
                </div>
                <p className="text-xs text-slate-400">
                  تتبع دقيق ومفصل لكل تعديل حدث في ورقة <strong className="text-white">"{getFieldName(currentSheet, currentDialect)}"</strong>.
                </p>
              </div>
              <button
                onClick={() => setShowAuditModal(false)}
                className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active User Switcher & Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-300 font-semibold">المستخدم الحالي:</span>
                <select
                  value={currentUser}
                  onChange={(e) => setCurrentUser(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  {AUDIT_USERS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Filter */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">نوع العملية:</span>
                <select
                  value={auditFilterAction}
                  onChange={(e) => setAuditFilterAction(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="ALL">الكل ({sheetAuditLogs.length})</option>
                  <option value="CREATE">إنشاء صف (CREATE)</option>
                  <option value="UPDATE">تعديل خانة (UPDATE)</option>
                  <option value="DELETE">حذف صف (DELETE)</option>
                  <option value="BULK_DELETE">حذف جماعي (BULK_DELETE)</option>
                  <option value="CSV_IMPORT">هاوردەی CSV</option>
                </select>
              </div>
            </div>

            {/* Logs List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {sheetAuditLogs.length === 0 ? (
                <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 space-y-2">
                  <History className="w-7 h-7 text-slate-600 mx-auto" />
                  <p className="text-xs font-semibold text-slate-300">لا توجد سجلات تدقيق حتى الآن</p>
                  <p className="text-[11px] text-slate-500">
                    أي تعديل على الخلايا أو حذف أو إضافة صفوف سيتم تسجيله هنا فوراً مع اسم المستخدم والوقت والقيمة السابقة.
                  </p>
                </div>
              ) : (
                sheetAuditLogs
                  .filter((entry) => {
                    if (auditFilterAction !== 'ALL' && entry.actionType !== auditFilterAction) {
                      return false;
                    }
                    if (!auditSearchQuery.trim()) return true;
                    const q = auditSearchQuery.toLowerCase();
                    return (
                      entry.rowIdentifier?.toLowerCase().includes(q) ||
                      entry.fieldName?.toLowerCase().includes(q) ||
                      entry.changedBy?.toLowerCase().includes(q) ||
                      String(entry.oldValue).toLowerCase().includes(q) ||
                      String(entry.newValue).toLowerCase().includes(q)
                    );
                  })
                  .map((log) => (
                    <div
                      key={log.id}
                      className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              log.actionType === 'CREATE'
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : log.actionType === 'UPDATE'
                                ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
                                : log.actionType === 'DELETE' || log.actionType === 'BULK_DELETE'
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                : 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                            }`}
                          >
                            {log.actionType}
                          </span>
                          <span className="font-semibold text-white">
                            {log.rowIdentifier || log.recordId}
                          </span>
                          <span className="text-slate-500 text-[11px]">
                            • {log.fieldName}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="text-slate-500 line-through">
                            السابق: {String(log.oldValue ?? '(فارغ)')}
                          </span>
                          <span className="text-slate-400">➔</span>
                          <span className="text-emerald-400 font-medium">
                            الجديد: {String(log.newValue ?? '(فارغ)')}
                          </span>
                        </div>
                      </div>

                      <div className="text-left sm:text-right shrink-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                          <User className="w-3 h-3 text-slate-500" />
                          <span>{log.changedBy}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                          <Clock className="w-3 h-3" />
                          <span>{log.timestamp}</span>
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <span className="text-xs text-slate-500 font-mono">
                إجمالي السجلات: {sheetAuditLogs.length}
              </span>
              <button
                onClick={() => setShowAuditModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                إغلاق (Close)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Field Validation Modal (قواعد التحقق) */}
      {selectedFieldForValidation && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 my-8 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" />
                  <span>قواعد التحقق من الحقل (Validation Rules)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  الحقل: <strong className="text-white">{getFieldName(selectedFieldForValidation, currentDialect)}</strong> ({selectedFieldForValidation.type})
                </p>
              </div>
              <button
                onClick={() => setSelectedFieldForValidation(null)}
                className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFieldValidation} className="space-y-3.5 flex-1 overflow-y-auto pr-1">
              {/* Presets */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  قوالب سريعة (Presets):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setValPattern('^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$');
                      setValCustomMsg('يرجى إدخال بريد إلكتروني صالح (Valid Email)');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] border border-slate-700 cursor-pointer"
                  >
                    Email Regex
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setValPattern('^07[5789]\\d{8}$');
                      setValCustomMsg('رقم الهاتف يجب أن يبدأ بـ 07 ويتكون من 11 رقماً');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] border border-slate-700 cursor-pointer"
                  >
                    هاتف عراقي/كردستاني (07xx)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setValMin('0');
                      setValCustomMsg('القيمة يجب أن تكون موجبة (>= 0)');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] border border-slate-700 cursor-pointer"
                  >
                    {'رقم موجب (>= 0)'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  نمط Regex (مثل: ^[A-Z0-9._%+-]+@...):
                </label>
                <input
                  type="text"
                  value={valPattern}
                  onChange={(e) => setValPattern(e.target.value)}
                  placeholder="Regex pattern..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    الحد الأدنى للرقم (Min):
                  </label>
                  <input
                    type="number"
                    value={valMin}
                    onChange={(e) => setValMin(e.target.value)}
                    placeholder="Min value"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    الحد الأقصى للرقم (Max):
                  </label>
                  <input
                    type="number"
                    value={valMax}
                    onChange={(e) => setValMax(e.target.value)}
                    placeholder="Max value"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    أقل عدد حروف (Min Len):
                  </label>
                  <input
                    type="number"
                    value={valMinLength}
                    onChange={(e) => setValMinLength(e.target.value)}
                    placeholder="Min length"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    أقصى عدد حروف (Max Len):
                  </label>
                  <input
                    type="number"
                    value={valMaxLength}
                    onChange={(e) => setValMaxLength(e.target.value)}
                    placeholder="Max length"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  رسالة الخطأ المخصصة (Custom Message):
                </label>
                <input
                  type="text"
                  value={valCustomMsg}
                  onChange={(e) => setValCustomMsg(e.target.value)}
                  placeholder="مثال: يرجى إدخال قيمة صحيحة..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedFieldForValidation(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  حفظ القواعد (Save Rules)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. QR Code & Public Share Modal (ڕەمزی QR و هاوبەشکردنی گشتی تۆمار) */}
      <QrRecordShareModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        sheet={currentSheet}
        record={selectedRecordForQr}
        currentDialect={currentDialect}
        exchangeRate={exchangeRate}
        onOpenPublicView={onOpenPublicRecordView}
      />

      {/* 5. Column Sparkline Analysis Popover (شیکاریی هێڵکاریی ستوونە ژمارەییەکان بە Recharts) */}
      {activeAnalyzeColumn && (
        <ColumnSparklinePopover
          field={activeAnalyzeColumn.field}
          records={filteredRecords}
          dialect={currentDialect}
          exchangeRate={exchangeRate}
          position={activeAnalyzeColumn.position}
          onClose={() => setActiveAnalyzeColumn(null)}
        />
      )}

      {/* 6. Row Detail View & Version History Modal (وردەکارییەکانی تۆمار و مێژووی وەشانەکان و گەڕاندنەوە) */}
      <RowDetailModal
        isOpen={Boolean(selectedRecordForDetail)}
        onClose={() => setSelectedRecordForDetail(null)}
        record={selectedRecordForDetail}
        sheet={currentSheet}
        currentDialect={currentDialect}
        exchangeRate={exchangeRate}
        currentUser={currentUser}
        initialTab={detailModalInitialTab}
        onCellChange={handleCellChange}
        onRestoreField={handleRestoreRowField}
        onOpenQrModal={handleOpenQrModal}
        onSaveAsTemplate={handleSaveRowAsTemplate}
        recordsList={filteredRecords}
        onSelectRecord={(rec) => setSelectedRecordForDetail(rec)}
      />
    </div>
  );
};
