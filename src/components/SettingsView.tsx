import React, { useState } from 'react';
import { SheetModel, BlockedIpEntry, Dialect, WebhookConfig } from '../types';
import { getUIText, DIALECT_LABELS, DIALECT_METADATA, getFieldName } from '../data/translations';
import { generateSqlDump, downloadSqlDumpFile } from '../lib/db';
import { testWebhookEndpoint, WebhookTestResult } from '../lib/webhookDispatcher';
import { 
  Settings, 
  Database, 
  Download, 
  Copy, 
  Check, 
  Eye, 
  RefreshCw, 
  FileCode, 
  CheckCircle2, 
  Server, 
  Layers, 
  HardDrive,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  Webhook,
  Globe,
  Play,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  Code2,
  X,
  Key,
  Radio,
  Zap,
  CheckCircle
} from 'lucide-react';

interface SettingsViewProps {
  sheets: SheetModel[];
  blockedIps: BlockedIpEntry[];
  exchangeRate: number;
  onExchangeRateChange: (rate: number) => void;
  currentDialect: Dialect;
  onDialectChange: (dialect: Dialect) => void;
  onResetToDefaults: () => void;
  webhooks?: WebhookConfig[];
  onUpdateWebhooks?: (webhooks: WebhookConfig[]) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  sheets,
  blockedIps,
  exchangeRate,
  onExchangeRateChange,
  currentDialect,
  onDialectChange,
  onResetToDefaults,
  webhooks = [],
  onUpdateWebhooks,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [lastExportedInfo, setLastExportedInfo] = useState<{ filename: string; sizeKb: number } | null>(null);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [sqlContent, setSqlContent] = useState('');
  const [copiedSql, setCopiedSql] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('Magic Kurdistan Workspace');
  const [savedSettings, setSavedSettings] = useState(false);

  // Webhooks state
  const [showWebhookModal, setShowWebhookModal] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookConfig | null>(null);
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvent, setWhEvent] = useState<WebhookConfig['event']>('RECORD_CREATED');
  const [whPlatform, setWhPlatform] = useState<WebhookConfig['platform']>('n8n');
  const [whSheetId, setWhSheetId] = useState<string>('ALL');
  const [whSecret, setWhSecret] = useState('');
  const [whActive, setWhActive] = useState(true);
  const [isTestingWhId, setIsTestingWhId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<{ id: string; success: boolean; message: string; payload?: any } | null>(null);
  const [showPayloadDoc, setShowPayloadDoc] = useState(false);
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [copiedUrlId, setCopiedUrlId] = useState<string | null>(null);

  const handleOpenAddWebhook = () => {
    setEditingWebhook(null);
    setWhName('');
    setWhUrl('');
    setWhEvent('RECORD_CREATED');
    setWhPlatform('n8n');
    setWhSheetId('ALL');
    setWhSecret('');
    setWhActive(true);
    setShowWebhookModal(true);
  };

  const handleOpenEditWebhook = (wh: WebhookConfig) => {
    setEditingWebhook(wh);
    setWhName(wh.name || '');
    setWhUrl(wh.targetUrl);
    setWhEvent(wh.event);
    setWhPlatform(wh.platform);
    setWhSheetId(wh.sheetId || 'ALL');
    setWhSecret(wh.secretToken || '');
    setWhActive(wh.isActive);
    setShowWebhookModal(true);
  };

  const handleSaveWebhookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whUrl.trim()) return;

    if (!onUpdateWebhooks) return;

    if (editingWebhook) {
      const updated = webhooks.map((w) =>
        w.id === editingWebhook.id
          ? {
              ...w,
              name: whName.trim() || 'وێبهووکی دەرەکی (Webhook)',
              targetUrl: whUrl.trim(),
              event: whEvent,
              platform: whPlatform,
              sheetId: whSheetId,
              secretToken: whSecret.trim() || undefined,
              isActive: whActive,
            }
          : w
      );
      onUpdateWebhooks(updated);
    } else {
      const newWh: WebhookConfig = {
        id: `wh_${Date.now()}`,
        name: whName.trim() || 'وێبهووکی نوێ (New Webhook)',
        targetUrl: whUrl.trim(),
        event: whEvent,
        platform: whPlatform,
        sheetId: whSheetId,
        secretToken: whSecret.trim() || undefined,
        isActive: whActive,
        lastStatus: 'PENDING',
      };
      onUpdateWebhooks([...webhooks, newWh]);
    }

    setShowWebhookModal(false);
    setEditingWebhook(null);
  };

  const handleToggleWebhook = (id: string) => {
    if (!onUpdateWebhooks) return;
    const updated = webhooks.map((wh) =>
      wh.id === id ? { ...wh, isActive: !wh.isActive } : wh
    );
    onUpdateWebhooks(updated);
  };

  const handleDeleteWebhook = (id: string) => {
    if (!onUpdateWebhooks) return;
    const updated = webhooks.filter((wh) => wh.id !== id);
    onUpdateWebhooks(updated);
  };

  const handleTestWebhook = async (wh: WebhookConfig) => {
    setIsTestingWhId(wh.id);
    try {
      const targetSheet = sheets.find((s) => s.id === wh.sheetId) || sheets[0];
      const result = await testWebhookEndpoint(wh, targetSheet);
      setTestFeedback({
        id: wh.id,
        success: result.success,
        message: result.message,
        payload: result.payload,
      });

      if (onUpdateWebhooks) {
        const updated = webhooks.map((w) =>
          w.id === wh.id
            ? {
                ...w,
                lastTriggeredAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
                lastStatus: (result.success ? 'SUCCESS' : 'FAILED') as 'SUCCESS' | 'FAILED',
              }
            : w
        );
        onUpdateWebhooks(updated);
      }
    } finally {
      setIsTestingWhId(null);
    }
  };

  const handleCopyUrl = (id: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrlId(id);
    setTimeout(() => setCopiedUrlId(null), 2000);
  };

  const sampleSchemaJson = JSON.stringify(
    {
      event: 'RECORD_CREATED',
      timestamp: '2026-10-14T15:00:00.000Z',
      source: 'Magic No-Code Platform (Kurdish ERP)',
      sheet: {
        id: 'sheet_invoices',
        slug: 'invoices',
        name: 'پسوولەکانی فرۆشتن',
      },
      record: {
        id: 'rec_1728918000',
        inv_number: 'INV-2026-001',
        customer_name: 'کۆمپانیای ئاسۆ',
        total_usd: 1500,
        total_iqd: 2295000,
        status: 'پەسەندکراو (Approved)',
      },
      metadata: {
        platform: 'Magic No-Code',
        version: '1.0.0',
      },
    },
    null,
    2
  );

  // Statistics
  const totalSheets = sheets.length;
  const totalRecords = sheets.reduce((acc, s) => acc + s.records.length, 0);
  const totalFields = sheets.reduce((acc, s) => acc + s.fields.length, 0);
  const totalBlocked = blockedIps.length;

  const handleBackupClick = () => {
    setIsExporting(true);
    try {
      const result = downloadSqlDumpFile(sheets, {
        exchangeRate,
        workspaceName,
      });
      setLastExportedInfo({
        filename: result.filename,
        sizeKb: Math.round((result.size / 1024) * 10) / 10,
      });
      // Update preview cache
      setSqlContent(result.sqlContent);
    } catch (err) {
      console.error('Backup error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleTogglePreview = () => {
    if (!sqlContent) {
      const fullDump = generateSqlDump(sheets, { exchangeRate, workspaceName });
      setSqlContent(fullDump);
    }
    setShowSqlPreview(!showSqlPreview);
  };

  const handleCopySql = () => {
    const textToCopy = sqlContent || generateSqlDump(sheets, { exchangeRate, workspaceName });
    setSqlContent(textToCopy);
    navigator.clipboard.writeText(textToCopy);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  const handleSaveGeneralSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSettings(true);
    setTimeout(() => setSavedSettings(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300">
              <Settings className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold text-white">
              {getUIText('settingsTab', currentDialect)}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            بەڕێوەبردنی تەواوی پلاتفۆرم، پاشەکەوتکردنی بنکەی دراوەی PostgreSQL (Backup SQL Dump)، فرە-دراو و زاراوەکان.
          </p>
        </div>

        {/* Quick Backup Trigger Pill */}
        <button
          onClick={handleBackupClick}
          disabled={isExporting}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/25 flex items-center gap-2 transition-all cursor-pointer"
        >
          <Database className="w-4 h-4" />
          <span>{getUIText('backupButton', currentDialect)}</span>
        </button>
      </div>

      {/* Main Grid: Backup Section (Prominent Card) and General Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: PostgreSQL Backup & SQL Dump Card */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xl space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-[11px] font-bold border border-emerald-500/20 mb-2">
                <HardDrive className="w-3.5 h-3.5" />
                <span>PostgreSQL 14 / 15 / 16 Compatible</span>
              </div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span>پاشەکەوتکردنی بنکەی داتا (PostgreSQL Database Backup)</span>
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                بە کلیکێک تەواوی بنکەی دراوەی ماجیک، خشتەکان، پەیوەندییەکان، فۆرمولاکان، کڕیاران و پسوولەکان وەک فایلی <code className="text-emerald-400 font-mono">.sql</code> داگرە بۆ سەر کۆمپیوتەرەکەت بە شێوەی خۆماڵی (Locally).
              </p>
            </div>
          </div>

          {/* Dataset Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/80 p-4 rounded-2xl border border-slate-800 font-mono text-xs">
            <div>
              <span className="text-slate-500 block text-[10px]">خشتەکان (Sheets)</span>
              <span className="text-white font-bold text-base">{totalSheets}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">تۆمارەکان (Records)</span>
              <span className="text-emerald-400 font-bold text-base">{totalRecords}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">کێڵگەکان (Fields)</span>
              <span className="text-indigo-400 font-bold text-base">{totalFields}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">IPـە بلۆککراوەکان</span>
              <span className="text-rose-400 font-bold text-base">{totalBlocked}</span>
            </div>
          </div>

          {/* Action Row with the Primary Backup Button */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={handleBackupClick}
              disabled={isExporting}
              className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-black text-sm px-6 py-3 rounded-2xl shadow-xl shadow-emerald-600/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2.5 cursor-pointer ring-2 ring-emerald-500/30"
            >
              <Download className={`w-4 h-4 ${isExporting ? 'animate-bounce' : ''}`} />
              <span>{isExporting ? 'خەریکی دروستکردنی فایلی SQL...' : 'داگرتنی فایلی SQL Dump (Backup)'}</span>
            </button>

            <button
              onClick={handleTogglePreview}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs px-4 py-3 rounded-2xl transition-all flex items-center gap-2 cursor-pointer"
            >
              <FileCode className="w-4 h-4 text-indigo-400" />
              <span>{showSqlPreview ? 'شاردنەوەی پێشبینین' : 'پێشبینینی کۆدی SQL'}</span>
            </button>

            <button
              onClick={handleCopySql}
              className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-2xl text-xs transition-colors cursor-pointer"
              title="کۆپیکردنی دەقی SQL Dump"
            >
              {copiedSql ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          {/* Success Banner */}
          {lastExportedInfo && (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-xs text-emerald-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  فایلی <strong>{lastExportedInfo.filename}</strong> بە قەبارەی ({lastExportedInfo.sizeKb} KB) بە سەرکەوتوویی لەسەر کۆمپیوتەرەکەت پاشەکەوتکرا.
                </span>
              </div>
            </div>
          )}

          {/* SQL Preview Box */}
          {showSqlPreview && (
            <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono pb-2 border-b border-slate-800">
                <span className="text-emerald-400">PostgreSQL Schema & Seed DDL</span>
                <button
                  onClick={handleCopySql}
                  className="text-xs text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiedSql ? 'کۆپی کرا!' : 'کۆپیکردنی هەموو'}
                </button>
              </div>
              <pre className="max-h-64 overflow-y-auto text-[11px] font-mono text-slate-300 leading-relaxed pr-1 select-all">
                {sqlContent || generateSqlDump(sheets, { exchangeRate, workspaceName })}
              </pre>
            </div>
          )}

          {/* How to Restore Guide */}
          <div className="border-t border-slate-800/80 pt-4 space-y-2 text-xs text-slate-400">
            <h4 className="font-bold text-slate-200 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-indigo-400" />
              <span>چۆن لە داتابەیسی پۆستگرێسدا ئەم فایلە بگەڕێنیتەوە (Restore)؟</span>
            </h4>
            <div className="bg-slate-950 p-2.5 rounded-xl font-mono text-[11px] text-emerald-400 overflow-x-auto">
              psql -U magic_admin -d magic_db -f magic_postgres_backup.sql
            </div>
          </div>
        </div>

        {/* Right Col: Workspace & General Settings */}
        <div className="space-y-6">
          {/* General Platform Config */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-indigo-400" />
              <span>ڕێکخستنە گشتییەکان (Workspace Settings)</span>
            </h3>

            <form onSubmit={handleSaveGeneralSettings} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-400 mb-1">
                  ناوی وۆرکسپەیس (Workspace Name):
                </label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-400 mb-1">
                  نرخی بنەڕەتی دینار ($1 = IQD):
                </label>
                <input
                  type="number"
                  value={exchangeRate}
                  onChange={(e) => onExchangeRateChange(Number(e.target.value) || 1530)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-amber-300 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-400 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{getUIText('language', currentDialect)}:</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {DIALECT_METADATA[currentDialect]?.dir === 'rtl' ? 'ڕاست بۆ چەپ (RTL)' : 'چەپ بۆ ڕاست (LTR)'}
                  </span>
                </label>

                <select
                  value={currentDialect}
                  onChange={(e) => onDialectChange(e.target.value as Dialect)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer mb-2"
                >
                  {(Object.keys(DIALECT_METADATA) as Dialect[]).map((d) => (
                    <option key={d} value={d}>
                      {DIALECT_METADATA[d].flag} {DIALECT_METADATA[d].native} ({DIALECT_METADATA[d].name}) - {DIALECT_METADATA[d].dir.toUpperCase()}
                    </option>
                  ))}
                </select>

                {/* Interactive Dialect Choice Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  {(Object.keys(DIALECT_METADATA) as Dialect[]).map((dKey) => {
                    const meta = DIALECT_METADATA[dKey];
                    const isSelected = dKey === currentDialect;
                    return (
                      <button
                        key={dKey}
                        type="button"
                        onClick={() => {
                          onDialectChange(dKey);
                          setSavedSettings(true);
                          setTimeout(() => setSavedSettings(false), 2200);
                        }}
                        className={`p-2.5 rounded-xl border text-right rtl:text-right ltr:text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                          isSelected
                            ? 'bg-indigo-600/20 border-indigo-500/60 ring-1 ring-indigo-500/40 shadow-sm'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-950'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm leading-none shrink-0">{meta.flag}</span>
                            <span className="font-bold text-white text-xs truncate">{meta.native}</span>
                          </div>
                          <span className={`text-[9px] font-mono px-1 rounded shrink-0 ${
                            meta.dir === 'rtl' 
                              ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30' 
                              : 'bg-teal-500/10 text-teal-300 border border-teal-500/30'
                          }`}>
                            {meta.dir.toUpperCase()}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-400 truncate">
                          {meta.region}
                        </div>

                        <div className="text-[10px] text-slate-500 italic truncate pt-1 border-t border-slate-800/60">
                          "{meta.greeting}"
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 rounded-xl transition-all shadow cursor-pointer mt-1"
              >
                پاشەکەوتکردنی ڕێکخستنەکان
              </button>

              {savedSettings && (
                <div className="text-emerald-400 text-[11px] font-bold text-center">
                  ✓ ڕێکخستنەکان بە سەرکەوتوویی نوێکرانەوە!
                </div>
              )}
            </form>
          </div>

          {/* Reset / Danger Zone */}
          <div className="bg-slate-900 border border-red-950/60 rounded-3xl p-6 shadow-xl space-y-3">
            <h3 className="text-xs font-bold text-red-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>ناوچەی مەترسیدار (Reset Data)</span>
            </h3>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              ئەگەر دەتەوێت هەموو داتاکان ڕیسێت بکەیتەوە بۆ قاڵبە سەرەتاییەکان، دەتوانیت سەرەتا فایلی Backup داگریت و دواتر ڕیسێتی بکەیتەوە.
            </p>
            <button
              onClick={() => {
                if (window.confirm('ئایا دڵنیایت لە ڕیسێتکردنەوەی هەموو خشتەکان بۆ باری سەرەتایی؟')) {
                  onResetToDefaults();
                }
              }}
              className="w-full bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/40 text-xs font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ڕیسێتکردنەوە بۆ باری سەرەتایی</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Section: API Integrations & Webhooks */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
        {/* Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-violet-500/20 text-violet-400 border border-violet-500/30">
                <Webhook className="w-5 h-5" />
              </span>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span>بەستنەوە بە ئەپ و خزمەتگوزارییە دەرەکییەکان (API Integrations & Webhooks)</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-violet-950 text-violet-300 border border-violet-800">
                  {webhooks.length} Webhook
                </span>
              </h3>
            </div>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              ناونیشانی وێبهووک (Webhook URLs) دیاریبکە بۆ ڕەوانەکردنی داتا بە شێوەی ڕاستەوخۆ بۆ <strong>n8n, Zapier, Make</strong> یان سێرڤەری تایبەت، هەر کاتێک دێڕێک لە خشتەکاندا زیادکرا یان دەستکاریکرا.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowPayloadDoc(!showPayloadDoc)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>{showPayloadDoc ? 'شاردنەوەی قاڵبی JSON' : 'قاڵبی داتای JSON'}</span>
            </button>

            <button
              onClick={handleOpenAddWebhook}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ وێبهووکی نوێ</span>
            </button>
          </div>
        </div>

        {/* JSON Schema Documentation Box */}
        {showPayloadDoc && (
          <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-indigo-400 font-bold">نموونەی فایلی JSON کە دەنێردرێت بۆ وێبهووک:</span>
                <span className="text-[10px] px-2 py-0.2 rounded bg-slate-900 text-slate-400">POST application/json</span>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(sampleSchemaJson);
                  setCopiedSchema(true);
                  setTimeout(() => setCopiedSchema(false), 2000);
                }}
                className="text-xs text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer font-sans"
              >
                {copiedSchema ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSchema ? 'کۆپی کرا!' : 'کۆپیکردنی JSON'}</span>
              </button>
            </div>
            <pre className="max-h-56 overflow-y-auto text-[11px] font-mono text-emerald-400 leading-relaxed pr-1 select-all bg-slate-950 p-2 rounded-xl">
              {sampleSchemaJson}
            </pre>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-slate-400 pt-1">
              <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="font-bold text-orange-400 block mb-0.5">n8n Workflow:</span>
                لە n8n گرێی Webhook دابنێ و ناونیشانی Production URL لێرە کۆپی بکە.
              </div>
              <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="font-bold text-amber-400 block mb-0.5">Zapier:</span>
                لە Zapier گرێی "Webhooks by Zapier (Catch Hook)" بەکاربهێنە.
              </div>
              <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="font-bold text-purple-400 block mb-0.5">Make (Integromat):</span>
                مۆدیوڵی "Custom Webhook" دروستبکە بۆ وەرگرتنی ڕاستەوخۆ.
              </div>
            </div>
          </div>
        )}

        {/* Test Result Toast Banner */}
        {testFeedback && (
          <div className={`p-4 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            testFeedback.success
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/40 border-red-500/40 text-red-300'
          }`}>
            <div className="flex items-center gap-2.5 font-medium">
              {testFeedback.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>{testFeedback.message}</span>
            </div>
            <button
              onClick={() => setTestFeedback(null)}
              className="text-slate-400 hover:text-white p-1 cursor-pointer text-[11px]"
            >
              داخستن ✕
            </button>
          </div>
        )}

        {/* Webhook Cards List */}
        {webhooks.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-slate-800 rounded-3xl space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/80 text-slate-500 flex items-center justify-center mx-auto">
              <Webhook className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-300">هیچ وێبهووکێک دیاری نەکراوە</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              دەتوانیت وێبهووک زیاد بکەیت تاوەکو لە کاتی زیادکردنی دێڕی نوێ یان دەستکاریکردنی تۆمارەکان، داتاکان ڕەوانەی سیستەمی دەرەکی بکرێن.
            </p>
            <button
              onClick={handleOpenAddWebhook}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer"
            >
              + دروستکردنی یەکەم وێبهووک
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {webhooks.map((wh) => {
              const targetSheetObj = sheets.find((s) => s.id === wh.sheetId);
              const targetSheetName = wh.sheetId === 'ALL' || !wh.sheetId
                ? 'هەموو خشتەکان (All Sheets)'
                : targetSheetObj
                ? getFieldName(targetSheetObj, currentDialect)
                : wh.sheetId;

              const isTesting = isTestingWhId === wh.id;

              return (
                <div
                  key={wh.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    wh.isActive
                      ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      : 'bg-slate-950/30 border-slate-900 opacity-60'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2 flex-1 min-w-[280px]">
                      {/* Top Badges & Name */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Platform Badge */}
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          wh.platform === 'n8n'
                            ? 'bg-orange-500/10 text-orange-400 border-orange-500/30'
                            : wh.platform === 'Zapier'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            : wh.platform === 'Make'
                            ? 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                            : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
                        }`}>
                          {wh.platform}
                        </span>

                        {/* Event Trigger Tag */}
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                          {wh.event === 'RECORD_CREATED' && 'کاتێک دێڕ زیاد دەکرێت (Row Added)'}
                          {wh.event === 'RECORD_UPDATED' && 'کاتێک دێڕ دەستکاری دەکرێت (Row Updated)'}
                          {wh.event === 'ALL_CHANGES' && 'دروستکردن و نوێکردنەوە (All Changes)'}
                          {wh.event === 'APPROVAL_NEEDED' && 'پەسەندکردن (Approval)'}
                        </span>

                        {/* Associated Sheet */}
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-900 text-indigo-300 border border-slate-800">
                          {targetSheetName}
                        </span>

                        {/* Active Indicator */}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          wh.isActive
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-500'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${wh.isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`}></span>
                          {wh.isActive ? 'چالاکە' : 'ناچالاکە'}
                        </span>
                      </div>

                      {/* Webhook Name */}
                      <h4 className="text-sm font-bold text-white">
                        {wh.name || 'وێبهووکی دەرەکی'}
                      </h4>

                      {/* URL Box with copy */}
                      <div className="flex items-center gap-2 max-w-xl">
                        <code className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 truncate select-all flex-1">
                          {wh.targetUrl}
                        </code>
                        <button
                          onClick={() => handleCopyUrl(wh.id, wh.targetUrl)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer shrink-0"
                          title="کۆپیکردنی URL"
                        >
                          {copiedUrlId === wh.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Secret token indicator & last trigger info */}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                        {wh.secretToken && (
                          <span className="flex items-center gap-1 text-slate-400">
                            <Key className="w-3 h-3 text-amber-400" />
                            <span>Bearer Secret داندراوە</span>
                          </span>
                        )}
                        {wh.lastTriggeredAt && (
                          <span className="flex items-center gap-1 text-slate-500">
                            <span>دوایین ناردن: {wh.lastTriggeredAt}</span>
                            {wh.lastStatus === 'SUCCESS' && (
                              <span className="text-emerald-400 font-bold">(سەرکەوتوو)</span>
                            )}
                            {wh.lastStatus === 'FAILED' && (
                              <span className="text-red-400 font-bold">(شکستی هێنا)</span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions Toolbar */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleTestWebhook(wh)}
                        disabled={isTesting}
                        className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-sm disabled:opacity-50"
                        title="ناردنی تاقیکاری بە داتای پسوولەی نموونەیی"
                      >
                        <Play className={`w-3.5 h-3.5 text-emerald-400 ${isTesting ? 'animate-spin' : ''}`} />
                        <span>{isTesting ? 'ناردن...' : 'تاقیکردنەوە'}</span>
                      </button>

                      <button
                        onClick={() => handleToggleWebhook(wh.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          wh.isActive
                            ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                        }`}
                      >
                        {wh.isActive ? 'ناچالاککردن' : 'چالاککردن'}
                      </button>

                      <button
                        onClick={() => handleOpenEditWebhook(wh)}
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl border border-slate-700 transition-colors cursor-pointer"
                        title="دەستکاریکردن"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteWebhook(wh.id)}
                        className="p-1.5 bg-slate-800 hover:bg-red-950/60 text-slate-400 hover:text-red-400 rounded-xl border border-slate-700 hover:border-red-800/40 transition-colors cursor-pointer"
                        title="سڕینەوەی وێبهووک"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Webhook Modal */}
      {showWebhookModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 w-full max-w-lg shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-violet-500/20 text-violet-400">
                  <Webhook className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-white">
                  {editingWebhook ? 'دەستکاریکردنی وێبهووک' : 'زیادکردنی وێبهووکی نوێ (Add Webhook)'}
                </h3>
              </div>
              <button
                onClick={() => setShowWebhookModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWebhookSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  ناوی وێبهووک (Webhook Label):
                </label>
                <input
                  type="text"
                  required
                  placeholder="بۆ نموونە: ئاگاداری تێلێگرام لە کاتی فاکتۆری نوێ"
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  ناونیشانی URL (Webhook Target URL):
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://n8n.mycompany.krd/webhook/..."
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono text-emerald-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    پلاتفۆرمی مەبەست:
                  </label>
                  <select
                    value={whPlatform}
                    onChange={(e) => setWhPlatform(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="n8n">n8n Automation</option>
                    <option value="Zapier">Zapier Catch Hook</option>
                    <option value="Make">Make (Integromat)</option>
                    <option value="Custom">Custom HTTP API</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    ڕووداوی هاندەر (Trigger Event):
                  </label>
                  <select
                    value={whEvent}
                    onChange={(e) => setWhEvent(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="RECORD_CREATED">کاتێک دێڕێک دروست دەکرێت (Row Added)</option>
                    <option value="RECORD_UPDATED">کاتێک دێڕێک دەستکاری دەکرێت (Row Updated)</option>
                    <option value="ALL_CHANGES">هەردووکیان (Row Added or Updated)</option>
                    <option value="APPROVAL_NEEDED">پەسەندکردن (Approval Needed)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  خشتەی پەیوەندیدار (Target Sheet):
                </label>
                <select
                  value={whSheetId}
                  onChange={(e) => setWhSheetId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="ALL">هەموو خشتەکان (All Sheets)</option>
                  {sheets.map((sheet) => (
                    <option key={sheet.id} value={sheet.id}>
                      {getFieldName(sheet, currentDialect)} ({sheet.slug})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  نهێنی پاراستن / Bearer Secret (ئارەزوومەندانە):
                </label>
                <input
                  type="password"
                  placeholder="token_secret_123..."
                  value={whSecret}
                  onChange={(e) => setWhSecret(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="whActive"
                  checked={whActive}
                  onChange={(e) => setWhActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500 accent-indigo-500 cursor-pointer"
                />
                <label htmlFor="whActive" className="text-slate-200 font-medium cursor-pointer">
                  وێبهووکەکە ڕاستەوخۆ چالاک بێت (Active)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowWebhookModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  پاشگەزبوونەوە
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  {editingWebhook ? 'پاشەکەوتکردنی گۆڕانکارییەکان' : '+ زیادکردنی وێبهووک'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
