import React, { useState, useMemo, useEffect } from 'react';
import { SheetModel, SheetRecord, FieldDefinition, Dialect, AuditLogEntry } from '../types';
import { getFieldName } from '../data/translations';
import { ClientFormulaEngine } from '../lib/formulaEngine';
import {
  X,
  History,
  FileSpreadsheet,
  RotateCcw,
  CheckCircle2,
  Clock,
  User,
  ArrowRight,
  ArrowLeft,
  Search,
  Filter,
  Check,
  Calendar,
  DollarSign,
  Calculator,
  ChevronLeft,
  ChevronRight,
  QrCode,
  Bookmark,
  Share2,
  AlertCircle,
  Sparkles,
  Layers,
  SlidersHorizontal,
  ExternalLink
} from 'lucide-react';

interface RowDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: SheetRecord | null;
  sheet: SheetModel;
  currentDialect: Dialect;
  exchangeRate: number;
  currentUser: string;
  initialTab?: 'details' | 'history';
  onCellChange: (recordId: string, fieldKey: string, newValue: any) => void;
  onRestoreField: (recordId: string, fieldKey: string, targetValue: any, fromLogEntry: AuditLogEntry) => void;
  onOpenQrModal?: (record: SheetRecord) => void;
  onSaveAsTemplate?: (record: SheetRecord) => void;
  recordsList?: SheetRecord[];
  onSelectRecord?: (record: SheetRecord) => void;
}

export const RowDetailModal: React.FC<RowDetailModalProps> = ({
  isOpen,
  onClose,
  record,
  sheet,
  currentDialect,
  exchangeRate,
  currentUser,
  initialTab = 'details',
  onCellChange,
  onRestoreField,
  onOpenQrModal,
  onSaveAsTemplate,
  recordsList = [],
  onSelectRecord,
}) => {
  const [activeTab, setActiveTab] = useState<'details' | 'history'>(initialTab);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [selectedFieldFilter, setSelectedFieldFilter] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const [isEditingFieldKey, setIsEditingFieldKey] = useState<string | null>(null);
  const [tempEditValue, setTempEditValue] = useState<any>('');

  // Sync tab with initialTab when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setRestoreFeedback(null);
      setIsEditingFieldKey(null);
    }
  }, [isOpen, initialTab, record?.id]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !record) return null;

  const isRtl = currentDialect !== 'en' && currentDialect !== 'ku_kurmanji';

  // Primary title of the record
  const primaryTitle = String(
    record.inv_number ||
    record.customer_name ||
    record.item_name ||
    record.sku ||
    record.req_id ||
    `تۆماری #${record.id}`
  );

  // Sheet audit logs filtering specifically for this record
  const sheetAuditLogs: AuditLogEntry[] = sheet.metadata?.auditLogs || sheet.auditLogs || [];
  const rowAuditLogs = useMemo(() => {
    return sheetAuditLogs.filter((log) => log.recordId === record.id);
  }, [sheetAuditLogs, record.id]);

  // Filtered and sorted audit logs
  const filteredAuditLogs = useMemo(() => {
    let result = [...rowAuditLogs];

    if (selectedFieldFilter !== 'ALL') {
      result = result.filter((log) => log.fieldKey === selectedFieldFilter);
    }

    if (historySearchQuery.trim()) {
      const q = historySearchQuery.toLowerCase();
      result = result.filter(
        (log) =>
          log.fieldName?.toLowerCase().includes(q) ||
          log.fieldKey?.toLowerCase().includes(q) ||
          log.changedBy?.toLowerCase().includes(q) ||
          String(log.oldValue ?? '').toLowerCase().includes(q) ||
          String(log.newValue ?? '').toLowerCase().includes(q) ||
          log.timestamp?.toLowerCase().includes(q)
      );
    }

    if (sortOrder === 'oldest') {
      result.reverse();
    }

    return result;
  }, [rowAuditLogs, selectedFieldFilter, historySearchQuery, sortOrder]);

  // Record navigation (Prev / Next)
  const currentIndex = recordsList.findIndex((r) => r.id === record.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < recordsList.length - 1;

  const handlePrevRecord = () => {
    if (hasPrev && onSelectRecord) {
      onSelectRecord(recordsList[currentIndex - 1]);
      setRestoreFeedback(null);
    }
  };

  const handleNextRecord = () => {
    if (hasNext && onSelectRecord) {
      onSelectRecord(recordsList[currentIndex + 1]);
      setRestoreFeedback(null);
    }
  };

  // Restore action handler
  const handlePerformRestore = (log: AuditLogEntry, targetValue: any, label: string) => {
    onRestoreField(record.id, log.fieldKey, targetValue, log);
    
    // Provide user feedback in Kurdish / Arabic / English
    const successMsg = currentDialect === 'ku_badini'
      ? `وەشانا پێشین یا ستوونا "${log.fieldName}" ب سەڕکەفتن هاتە ڤەگەڕاندن بۆ: ${String(targetValue ?? '(بەتاڵ)')}`
      : currentDialect === 'ku_kurmanji'
      ? `Guhartina berê ya stûna "${log.fieldName}" bi serkeftin hat vegerandin: ${String(targetValue ?? '(vala)')}`
      : currentDialect === 'ar_iraqi'
      ? `رجّعنا القيمة السابقة مال الحقل "${log.fieldName}" بنجاح إلى: ${String(targetValue ?? '(فارغ)')}`
      : currentDialect === 'ar'
      ? `تمت استعادة القيمة السابقة للحقل "${log.fieldName}" بنجاح إلى: ${String(targetValue ?? '(فارغ)')}`
      : currentDialect === 'en'
      ? `Successfully restored "${log.fieldName}" to previous value: ${String(targetValue ?? '(empty)')}`
      : `وەشانی پێشووی ستوونی "${log.fieldName}" بە سەرکەوتوویی گەڕێندرایەوە بۆ: ${String(targetValue ?? '(بەتاڵ)')}`;

    setRestoreFeedback(successMsg);
    setTimeout(() => {
      setRestoreFeedback(null);
    }, 4500);
  };

  // Save in-place edit inside details tab
  const handleSaveInlineEdit = (fieldKey: string) => {
    onCellChange(record.id, fieldKey, tempEditValue);
    setIsEditingFieldKey(null);
  };

  // Jump to history tab filtered by field
  const handleJumpToFieldHistory = (fieldKey: string) => {
    setSelectedFieldFilter(fieldKey);
    setActiveTab('history');
  };

  // Localized texts
  const t = {
    modalTitle: {
      ku_sorani: 'وردەکارییەکانی تۆمار و مێژووی وەشانەکان',
      ku_badini: 'هویرکاریێن تۆمارێ و مێژوویا وەشانان',
      ku_kurmanji: 'Hûrguliyên Tomarê û Dîroka Guhartinan',
      ku_hawrami: 'وردەکارییەکێ تۆماری و مێژوو وەشانەکا',
      ar: 'تفاصيل السجل وسجل الإصدارات والتعديلات',
      ar_iraqi: 'تفاصيل السجل وتاريخ النسخ والتعديلات',
      en: 'Row Details & Version History',
    }[currentDialect] || 'وردەکارییەکانی تۆمار و مێژووی وەشانەکان',
    tabDetails: {
      ku_sorani: 'وردەکاریی خانەکان (Details)',
      ku_badini: 'هویرکاریێن خانەیان (Details)',
      ku_kurmanji: 'Hûrguliyên Xaneyan',
      ku_hawrami: 'وردەکاری خانەکا (Details)',
      ar: 'تفاصيل الحقول (Fields)',
      ar_iraqi: 'تفاصيل الخانات والحقول (Fields)',
      en: 'Record Details',
    }[currentDialect] || 'وردەکاریی خانەکان (Details)',
    tabHistory: {
      ku_sorani: 'مێژووی وەشانەکان (Version History)',
      ku_badini: 'مێژوویا وەشانان (Version History)',
      ku_kurmanji: 'Dîroka Guhartinan',
      ku_hawrami: 'مێژوو وەشانەکا (Version History)',
      ar: 'سجل الإصدارات (Version History)',
      ar_iraqi: 'سجل النسخ والتعديلات (Version History)',
      en: 'Version History',
    }[currentDialect] || 'مێژووی وەشانەکان (Version History)',
    restoreBtn: {
      ku_sorani: 'گەڕاندنەوە بۆ ئەم نرخە',
      ku_badini: 'ڤەگەڕاندن بۆ ڤێ بهایێ',
      ku_kurmanji: 'Vegere vê nirxê',
      ku_hawrami: 'گەڕنایۆ پەی ئی نەرخی',
      ar: 'استعادة لهذه القيمة',
      ar_iraqi: 'رجّع لهاي القيمة',
      en: 'Restore This Value',
    }[currentDialect] || 'گەڕاندنەوە بۆ ئەم نرخە',
    restoreOldBtn: {
      ku_sorani: 'گەڕاندنەوەی نرخی پێشوو',
      ku_badini: 'ڤەگەڕاندنا بهایێ کەڤن',
      ku_kurmanji: 'Vegere nirxê berê',
      ku_hawrami: 'گەڕنایۆ نەرخو وەڵینی',
      ar: 'استعادة القيمة السابقة',
      ar_iraqi: 'رجّع القيمة القديمة',
      en: 'Restore Previous Value',
    }[currentDialect] || 'گەڕاندنەوەی نرخی پێشوو',
    oldVal: {
      ku_sorani: 'نرخی پێشوو',
      ku_badini: 'بهایێ بەرێ',
      ku_kurmanji: 'Nirxê Berê',
      ku_hawrami: 'نەرخو وەڵینی',
      ar: 'القيمة السابقة',
      ar_iraqi: 'القيمة القديمة',
      en: 'Old Value',
    }[currentDialect] || 'نرخی پێشوو',
    newVal: {
      ku_sorani: 'نرخی نوێ',
      ku_badini: 'بهایێ نوی',
      ku_kurmanji: 'Nirxê Nû',
      ku_hawrami: 'نەرخو تازە',
      ar: 'القيمة الجديدة',
      ar_iraqi: 'القيمة الجديدة',
      en: 'New Value',
    }[currentDialect] || 'نرخی نوێ',
    currentVal: {
      ku_sorani: 'نرخی ئێستای خشتە:',
      ku_badini: 'بهایێ نوکە د خشتەی دا:',
      ku_kurmanji: 'Nirxê Niha:',
      ku_hawrami: 'نەرخو ئیسەو خشتەی:',
      ar: 'القيمة الحالية في الجدول:',
      ar_iraqi: 'القيمة الحالية بالجدول:',
      en: 'Current live value:',
    }[currentDialect] || 'نرخی ئێستای خشتە:',
    emptyHistoryTitle: {
      ku_sorani: 'هیچ مێژوویەکی دەستکاری بۆ ئەم تۆمارە نییە',
      ku_badini: 'چ مێژوویا دەستکاریکرنێ بۆ ڤێ تۆمارێ نینە',
      ku_kurmanji: 'Tu dîroka guhartinê bo vê tomarê tune ye',
      ku_hawrami: 'هیچ مێژووی دەسکاریکەردەی پەی ئی تۆماریە نیەن',
      ar: 'لا يوجد سجل تعديلات سابقة لهذا السجل',
      ar_iraqi: 'ماكو أي تعديلات سابقة مسجلة لهذا السطر',
      en: 'No version history recorded for this row yet',
    }[currentDialect] || 'هیچ مێژوویەکی دەستکاری بۆ ئەم تۆمارە نییە',
    emptyHistoryDesc: {
      ku_sorani: 'هەر گۆڕانکارییەک لە خشتەکە یان لە تەبەی وردەکارییەکان ئەنجام بدەیت، دەستبەجێ لێرە وەک وەشانی نوێ لە لۆگی سیستەمدا تۆمار دەکرێت و دەتوانیت لە هەر ساتێکدا بیگەڕێنیتەوە.',
      ku_badini: 'هەر گوهارتنەک د خشتەی دا یان هویرکاریان دا بهێتە کرن، دێ ل ڤێرە وەک وەشانەکا نوی هێتە تۆمارکرن و دشێی ل هەر دەمەکێ ڤەگێڕی.',
      ku_kurmanji: 'Her guhartina ku di xşteyê de pêk were, yekser wek guhartineke nû li vir tê tomarkirin û hûn dikarin her dem lê vegerin.',
      ku_hawrami: 'هەر ئاڵوگۆڕێو چە خشتەکەینە یان چە تەبەو وردەکاریەکا بکەری، دەسبەجێ پیگەینە وێنەو وەشانی تازەی قەید مەکریۆ و مەتاوی هەر وەختێو بیگیڕیەو.',
      ar: 'أي تعديل تقوم به على الخلايا في الجدول أو من صفحة التفاصيل، سيتم أرشفته هنا فوراً مع القيمة السابقة والوقت والمستخدم لتتمكن من استعادته بنقرة واحدة.',
      ar_iraqi: 'أي تعديل تسويه على الخانات بالجدول أو من شاشة التفاصيل، راح ينحفظ هنا راساً وياه القيمة القديمة والوقت والمستخدم وتكدر ترجعه بضغطة زر.',
      en: 'Any edits made to this row will be tracked in the audit log and listed here chronologically, allowing you to restore previous values with 1 click.',
    }[currentDialect] || 'هەر گۆڕانکارییەک لە خشتەکە یان لە تەبەی وردەکارییەکان ئەنجام بدەیت، دەستبەجێ لێرە وەک وەشانی نوێ لە لۆگی سیستەمدا تۆمار دەکرێت و دەتوانیت لە هەر ساتێکدا بیگەڕێنیتەوە.',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto border-t-2 border-t-indigo-500/50">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white truncate">
                  {primaryTitle}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                  {sheet.nameKuSorani || sheet.nameEn}
                </span>
                {rowAuditLogs.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                    <History className="w-3 h-3" />
                    <span>{rowAuditLogs.length} وەشان</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {t.modalTitle}
              </p>
            </div>
          </div>

          {/* Header controls: Prev/Next & QR & Close */}
          <div className="flex items-center gap-2 shrink-0">
            {recordsList.length > 1 && (
              <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5">
                <button
                  onClick={handlePrevRecord}
                  disabled={!hasPrev}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  title="تۆماری پێشوو (Previous Record)"
                >
                  {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <span className="px-2 text-[11px] font-mono text-slate-400">
                  {currentIndex + 1} / {recordsList.length}
                </span>
                <button
                  onClick={handleNextRecord}
                  disabled={!hasNext}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  title="تۆماری دواتر (Next Record)"
                >
                  {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            )}

            {onOpenQrModal && (
              <button
                onClick={() => onOpenQrModal(record)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                title="ڕەمزی QR و هاوبەشکردنی گشتی"
              >
                <QrCode className="w-3.5 h-3.5 text-indigo-400" />
                <span>QR</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="داخستن (Close)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-5 pt-3 bg-slate-950/40 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('details')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer ${
                activeTab === 'details'
                  ? 'border-indigo-500 text-indigo-400 bg-slate-900/90 shadow-sm'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t.tabDetails}</span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'border-indigo-500 text-indigo-400 bg-slate-900/90 shadow-sm'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
              }`}
            >
              <History className="w-4 h-4" />
              <span>{t.tabHistory}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                  rowAuditLogs.length > 0
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold'
                    : 'bg-slate-800 text-slate-500'
                }`}
              >
                {rowAuditLogs.length}
              </span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400">
            <User className="w-3 h-3 text-slate-500" />
            <span>بەکارهێنەری ئێستا:</span>
            <span className="text-white font-medium">{currentUser.split(' ')[0]}</span>
          </div>
        </div>

        {/* Restore Notification Feedback Banner */}
        {restoreFeedback && (
          <div className="px-5 py-2.5 bg-emerald-500/10 border-b border-emerald-500/30 flex items-center justify-between gap-3 text-xs text-emerald-400 animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span className="font-semibold">{restoreFeedback}</span>
            </div>
            <button
              onClick={() => setRestoreFeedback(null)}
              className="text-emerald-400 hover:text-emerald-300 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: RECORD DETAILS */}
          {activeTab === 'details' && (
            <div className="space-y-4">
              {/* Quick actions top bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-950/50 rounded-2xl border border-slate-800/80 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
                  <span>
                    دەتوانیت هەر نرخێک لەم پەڕەیە دەستکاری بکەیت، گۆڕانکارییەکان یەکسەر تۆمار دەکرێن و بەستراوەن بە مێژووەوە.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('history')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 font-semibold transition-colors cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>سەردانی مێژووی وەشانەکان ({rowAuditLogs.length})</span>
                  </button>
                </div>
              </div>

              {/* Grid of Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {sheet.fields.map((col) => {
                  const val = record[col.key];
                  const fieldTitle = getFieldName(col, currentDialect);
                  const isEditing = isEditingFieldKey === col.key;
                  const isCalculated = col.type === 'FORMULA';
                  const fieldLogsCount = rowAuditLogs.filter((l) => l.fieldKey === col.key).length;

                  return (
                    <div
                      key={col.id}
                      className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 hover:border-slate-700/80 transition-all space-y-2 flex flex-col justify-between"
                    >
                      {/* Field Card Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white">
                            {fieldTitle}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                            {col.type}
                          </span>
                        </div>

                        {fieldLogsCount > 0 && (
                          <button
                            onClick={() => handleJumpToFieldHistory(col.key)}
                            className="flex items-center gap-1 text-[10px] text-amber-400/90 hover:text-amber-300 font-semibold px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/20 cursor-pointer"
                            title={`بینینی ${fieldLogsCount} دەستکاری بۆ ئەم خانەیە`}
                          >
                            <History className="w-3 h-3" />
                            <span>{fieldLogsCount} وەشان</span>
                          </button>
                        )}
                      </div>

                      {/* Field Value Display or In-place Editor */}
                      <div className="pt-1">
                        {isCalculated ? (
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs font-bold text-indigo-300">
                            <span>
                              {col.key.includes('iqd')
                                ? `${Number(val || 0).toLocaleString()} د.ع`
                                : `$${Number(val || 0).toLocaleString()}`}
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-slate-500 font-normal">
                              <Calculator className="w-3 h-3 text-indigo-400" />
                              <span>هاوکێشەی خۆکار</span>
                            </span>
                          </div>
                        ) : col.type === 'DROPDOWN' && col.options ? (
                          <select
                            value={val ?? ''}
                            onChange={(e) => onCellChange(record.id, col.key, e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer font-medium"
                          >
                            <option value="">-- دیاریبکە --</option>
                            {col.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : col.type === 'NUMBER' || col.type === 'CURRENCY_USD' || col.type === 'CURRENCY_IQD' ? (
                          <div className="relative flex items-center">
                            <input
                              type="number"
                              defaultValue={val ?? ''}
                              onBlur={(e) => {
                                const newV = e.target.value === '' ? '' : Number(e.target.value);
                                if (newV !== val) {
                                  onCellChange(record.id, col.key, newV);
                                }
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              placeholder="0"
                            />
                            {col.type === 'CURRENCY_USD' && (
                              <span className="absolute left-3 text-slate-500 font-mono text-xs select-none">
                                $
                              </span>
                            )}
                          </div>
                        ) : col.type === 'DATE' ? (
                          <input
                            type="date"
                            defaultValue={val ?? ''}
                            onBlur={(e) => {
                              if (e.target.value !== val) {
                                onCellChange(record.id, col.key, e.target.value);
                              }
                            }}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        ) : (
                          <input
                            type="text"
                            defaultValue={val ?? ''}
                            onBlur={(e) => {
                              if (e.target.value !== val) {
                                onCellChange(record.id, col.key, e.target.value);
                              }
                            }}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            placeholder="..."
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: VERSION HISTORY (REQUESTED BY USER) */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              {/* Filter & Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-950/70 rounded-2xl border border-slate-800">
                {/* Search */}
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    value={historySearchQuery}
                    onChange={(e) => setHistorySearchQuery(e.target.value)}
                    placeholder="گەڕان لە مێژووی ئەم تۆمارەدا (خانە، دەستکاریکەر، بەها)..."
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  {historySearchQuery && (
                    <button
                      onClick={() => setHistorySearchQuery('')}
                      className="absolute left-3 top-2.5 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter by field */}
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    value={selectedFieldFilter}
                    onChange={(e) => setSelectedFieldFilter(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="ALL">هەموو ستوونەکان ({rowAuditLogs.length})</option>
                    {sheet.fields.map((f) => {
                      const count = rowAuditLogs.filter((l) => l.fieldKey === f.key).length;
                      return (
                        <option key={f.key} value={f.key}>
                          {getFieldName(f, currentDialect)} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Sort Order */}
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
                  <button
                    onClick={() => setSortOrder('newest')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      sortOrder === 'newest'
                        ? 'bg-indigo-600 text-white font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    نوێترین
                  </button>
                  <button
                    onClick={() => setSortOrder('oldest')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      sortOrder === 'oldest'
                        ? 'bg-indigo-600 text-white font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    کۆنترین
                  </button>
                </div>
              </div>

              {/* Version History Timeline */}
              {filteredAuditLogs.length === 0 ? (
                <div className="py-14 px-6 text-center rounded-3xl border border-dashed border-slate-800 bg-slate-950/40 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 flex items-center justify-center mx-auto">
                    <History className="w-6 h-6 text-slate-600" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {t.emptyHistoryTitle}
                  </h3>
                  <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                    {t.emptyHistoryDesc}
                  </p>
                  <div className="pt-2">
                    <button
                      onClick={() => setActiveTab('details')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>تەماشاکردنی خانەکان و دەستکاریکردن</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="relative pl-2 pr-2 py-2 space-y-4">
                  {/* Vertical Timeline Guide Line */}
                  <div className="absolute right-6 top-3 bottom-3 w-0.5 bg-gradient-to-b from-indigo-500/50 via-slate-800 to-transparent pointer-events-none" />

                  {filteredAuditLogs.map((log, index) => {
                    const currentLiveVal = record[log.fieldKey];
                    const isSameAsCurrentLive =
                      String(currentLiveVal ?? '') === String(log.oldValue ?? '');
                    const isNewValueLive =
                      String(currentLiveVal ?? '') === String(log.newValue ?? '');

                    return (
                      <div
                        key={log.id}
                        className="relative pr-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4 p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90 hover:border-slate-700 transition-all shadow-sm group"
                      >
                        {/* Timeline Node Icon */}
                        <div className="absolute right-4 top-5 w-4 h-4 rounded-full bg-slate-900 border-2 border-indigo-500 flex items-center justify-center shadow-sm -mr-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                        </div>

                        {/* Event Details */}
                        <div className="space-y-2.5 flex-1 min-w-0">
                          {/* Log Meta Header */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                log.actionType === 'CREATE'
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : log.actionType === 'UPDATE'
                                  ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
                                  : 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                              }`}
                            >
                              {log.actionType}
                            </span>

                            <span className="font-bold text-white text-xs">
                              {log.fieldName || log.fieldKey}
                            </span>

                            <span className="text-[10px] font-mono text-slate-500 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                              {log.fieldKey}
                            </span>
                          </div>

                          {/* Diff Comparison Card: Old Value ➔ New Value */}
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {/* Old Value */}
                            <div className="px-3 py-1.5 rounded-xl bg-rose-950/30 border border-rose-500/30 flex items-center gap-1.5">
                              <span className="text-[10px] text-rose-400 font-medium">
                                {t.oldVal}:
                              </span>
                              <span className="text-slate-300 font-mono font-medium line-through decoration-rose-500/60">
                                {String(log.oldValue ?? '(بەتاڵ)')}
                              </span>
                            </div>

                            <ArrowLeft className={`w-3.5 h-3.5 text-slate-500 shrink-0 ${isRtl ? '' : 'rotate-180'}`} />

                            {/* New Value */}
                            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center gap-1.5">
                              <span className="text-[10px] text-emerald-400 font-medium">
                                {t.newVal}:
                              </span>
                              <span className="text-emerald-300 font-mono font-bold">
                                {String(log.newValue ?? '(بەتاڵ)')}
                              </span>
                            </div>
                          </div>

                          {/* Current Value Context */}
                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span>{t.currentVal}</span>
                            <span className="text-white font-mono font-semibold">
                              {String(currentLiveVal ?? '(بەتاڵ)')}
                            </span>
                            {isSameAsCurrentLive && (
                              <span className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                یەکسانە بە نرخی پێشوو
                              </span>
                            )}
                            {isNewValueLive && (
                              <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                                نرخی هەنووکەیی
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Author, Timestamp & Restore Action Buttons */}
                        <div className="flex flex-col sm:items-end justify-between gap-3 shrink-0 pt-2 sm:pt-0">
                          {/* User & Time */}
                          <div className="space-y-1 sm:text-left text-right">
                            <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                              <User className="w-3.5 h-3.5 text-indigo-400" />
                              <span>{log.changedBy}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                              <Clock className="w-3 h-3" />
                              <span>{log.timestamp}</span>
                            </div>
                          </div>

                          {/* Restore Buttons */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {/* Restore to Old Value */}
                            <button
                              onClick={() => handlePerformRestore(log, log.oldValue, 'oldValue')}
                              disabled={isSameAsCurrentLive}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
                                isSameAsCurrentLive
                                  ? 'bg-slate-800/50 text-slate-500 border border-slate-800 cursor-not-allowed opacity-50'
                                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30 hover:scale-[1.02]'
                              }`}
                              title={`گەڕاندنەوەی نرخی ئەم خانەیە بۆ نرخی پێشوو: ${String(log.oldValue ?? '')}`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{t.restoreOldBtn}</span>
                            </button>

                            {/* Restore to this New Value (if not current) */}
                            {!isNewValueLive && (
                              <button
                                onClick={() => handlePerformRestore(log, log.newValue, 'newValue')}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
                                title={`گەڕاندنەوە بۆ ئەم نرخە: ${String(log.newValue ?? '')}`}
                              >
                                <span>بۆ {String(log.newValue ?? '')}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <span className="font-mono">ID: {record.id}</span>
            <span>•</span>
            <span>
              کۆی دەستکارییە تۆمارکراوەکان: <strong className="text-white font-mono">{rowAuditLogs.length}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onSaveAsTemplate && (
              <button
                onClick={() => onSaveAsTemplate(record)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-amber-400" />
                <span>پاشەکەوتکردن وەک قاڵب</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold transition-colors cursor-pointer"
            >
              داخستن (Close)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
