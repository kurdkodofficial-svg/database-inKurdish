import React, { useState, useEffect, useRef } from 'react';
import { Dialect, SheetModel, BlockedIpEntry, WebhookConfig } from './types';
import { 
  INITIAL_INVOICES, 
  INITIAL_CUSTOMERS, 
  INITIAL_INVENTORY, 
  INITIAL_APPROVALS,
  INITIAL_BLOCKED_IPS,
  INITIAL_EXCHANGE_RATE,
  INITIAL_WEBHOOKS
} from './data/initialData';
import { DIALECT_LABELS, getUIText } from './data/translations';
import { Navbar } from './components/Navbar';
import { SpreadsheetView } from './components/SpreadsheetView';
import { AIAgentView } from './components/AIAgentView';
import { SecurityView } from './components/SecurityView';
import { SeoOptimizerView } from './components/SeoOptimizerView';
import { ZipExportModal } from './components/ZipExportModal';
import { KanbanAndAnalyticsView } from './components/KanbanAndAnalyticsView';
import { SettingsView } from './components/SettingsView';
import { PublicRecordView } from './components/PublicRecordView';
import { parsePublicRecordFromUrl, DecodedPublicRecord } from './lib/qrShareHelper';
import { downloadProjectZip } from './lib/zipExporter';
import { 
  FileSpreadsheet, 
  Bot, 
  ShieldCheck, 
  Search, 
  FolderGit2, 
  BarChart3, 
  Grid,
  CheckCircle,
  CheckCircle2,
  Download
} from 'lucide-react';

const STORAGE_KEY = 'magic_database_state_v1';

interface StoredAppState {
  sheets: SheetModel[];
  activeSheetId: string;
  exchangeRate: number;
  currentDialect: Dialect;
  sheetViewMode: 'grid' | 'kanban';
  blockedIps: BlockedIpEntry[];
  webhooks?: WebhookConfig[];
  lastSavedAt?: string;
}

const loadStoredState = (): StoredAppState | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
      return parsed as StoredAppState;
    }
  } catch (e) {
    console.warn('Failed to load stored state from localStorage:', e);
  }
  return null;
};

export default function App() {
  // Load initial state from localStorage if available
  const [cachedState] = useState(() => loadStoredState());

  const [currentDialect, setCurrentDialect] = useState<Dialect>(
    cachedState?.currentDialect || 'ku_sorani'
  );
  const [activeTab, setActiveTab] = useState<'sheets' | 'ai' | 'security' | 'seo' | 'github' | 'settings'>('sheets');
  const [exchangeRate, setExchangeRate] = useState<number>(
    cachedState?.exchangeRate ?? INITIAL_EXCHANGE_RATE
  );
  const [sheets, setSheets] = useState<SheetModel[]>(
    cachedState?.sheets || [
      INITIAL_INVOICES,
      INITIAL_CUSTOMERS,
      INITIAL_INVENTORY,
      INITIAL_APPROVALS,
    ]
  );
  const [activeSheetId, setActiveSheetId] = useState<string>(
    cachedState?.activeSheetId || INITIAL_INVOICES.id
  );
  const [sheetViewMode, setSheetViewMode] = useState<'grid' | 'kanban'>(
    cachedState?.sheetViewMode || 'grid'
  );
  const [blockedIps, setBlockedIps] = useState<BlockedIpEntry[]>(
    cachedState?.blockedIps || INITIAL_BLOCKED_IPS
  );
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>(
    cachedState?.webhooks || INITIAL_WEBHOOKS
  );
  const [isZipModalOpen, setIsZipModalOpen] = useState(false);
  const [isDownloadingFastZip, setIsDownloadingFastZip] = useState(false);

  // Public Shared Record view (from QR Code or share URL)
  const [publicRecordData, setPublicRecordData] = useState<DecodedPublicRecord | null>(() => {
    if (typeof window !== 'undefined') {
      return parsePublicRecordFromUrl(window.location.search || window.location.hash);
    }
    return null;
  });

  // Listen to popstate or url changes for QR code public view
  useEffect(() => {
    const handleLocationChange = () => {
      const parsed = parsePublicRecordFromUrl(window.location.search || window.location.hash, sheets);
      setPublicRecordData(parsed);
    };

    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, [sheets]);

  const handleBackFromPublicView = () => {
    setPublicRecordData(null);
    if (typeof window !== 'undefined' && window.history) {
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history.pushState({}, '', cleanUrl);
    }
  };

  const handleOpenPublicPreview = (url: string) => {
    try {
      const urlObj = new URL(url);
      const parsed = parsePublicRecordFromUrl(urlObj.search, sheets);
      if (parsed) {
        setPublicRecordData(parsed);
        if (typeof window !== 'undefined' && window.history) {
          window.history.pushState({}, '', url);
        }
      } else {
        window.open(url, '_blank');
      }
    } catch {
      window.open(url, '_blank');
    }
  };

  // Auto-Save notification & timestamp
  const [lastSavedTimestamp, setLastSavedTimestamp] = useState<string | null>(
    cachedState?.lastSavedAt || null
  );
  const [showAutoSaveToast, setShowAutoSaveToast] = useState(false);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Latest state reference for the 5-second interval timer
  const latestStateRef = useRef({
    sheets,
    activeSheetId,
    exchangeRate,
    currentDialect,
    sheetViewMode,
    blockedIps,
    webhooks,
  });

  useEffect(() => {
    latestStateRef.current = {
      sheets,
      activeSheetId,
      exchangeRate,
      currentDialect,
      sheetViewMode,
      blockedIps,
      webhooks,
    };
  }, [sheets, activeSheetId, exchangeRate, currentDialect, sheetViewMode, blockedIps, webhooks]);

  // Keep track of the last persisted payload string to only save and toast when modified
  const lastSavedPayloadRef = useRef<string>(
    JSON.stringify({
      sheets: cachedState?.sheets || [
        INITIAL_INVOICES,
        INITIAL_CUSTOMERS,
        INITIAL_INVENTORY,
        INITIAL_APPROVALS,
      ],
      activeSheetId: cachedState?.activeSheetId || INITIAL_INVOICES.id,
      exchangeRate: cachedState?.exchangeRate ?? INITIAL_EXCHANGE_RATE,
      currentDialect: cachedState?.currentDialect || 'ku_sorani',
      sheetViewMode: cachedState?.sheetViewMode || 'grid',
      blockedIps: cachedState?.blockedIps || INITIAL_BLOCKED_IPS,
      webhooks: cachedState?.webhooks || INITIAL_WEBHOOKS,
    })
  );

  // Auto-save interval: runs every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      try {
        const current = latestStateRef.current;
        const currentPayload = JSON.stringify({
          sheets: current.sheets,
          activeSheetId: current.activeSheetId,
          exchangeRate: current.exchangeRate,
          currentDialect: current.currentDialect,
          sheetViewMode: current.sheetViewMode,
          blockedIps: current.blockedIps,
          webhooks: current.webhooks,
        });

        // If changes occurred since the last save
        if (currentPayload !== lastSavedPayloadRef.current) {
          const timeString = new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          });

          const dataToSave: StoredAppState = {
            ...current,
            lastSavedAt: timeString,
          };

          localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
          lastSavedPayloadRef.current = currentPayload;
          setLastSavedTimestamp(timeString);

          // Show non-intrusive toast notification
          setShowAutoSaveToast(true);
          if (toastTimeoutRef.current) {
            clearTimeout(toastTimeoutRef.current);
          }
          toastTimeoutRef.current = setTimeout(() => {
            setShowAutoSaveToast(false);
          }, 2400);
        }
      } catch (err) {
        console.warn('Auto-save error to localStorage:', err);
      }
    }, 5000);

    return () => {
      clearInterval(timer);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Sync document direction and lang attribute whenever dialect changes
  useEffect(() => {
    const isRtl = DIALECT_LABELS[currentDialect].dir === 'rtl';
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = currentDialect.startsWith('ku') ? 'ku' : currentDialect;
  }, [currentDialect]);

  // Reset database to initial template values and clear localStorage
  const handleResetToDefaults = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.warn('Failed to clear storage:', e);
    }
    const defaultSheets = [
      INITIAL_INVOICES,
      INITIAL_CUSTOMERS,
      INITIAL_INVENTORY,
      INITIAL_APPROVALS,
    ];
    setSheets(defaultSheets);
    setActiveSheetId(INITIAL_INVOICES.id);
    setBlockedIps(INITIAL_BLOCKED_IPS);
    setExchangeRate(INITIAL_EXCHANGE_RATE);
    setWebhooks(INITIAL_WEBHOOKS);
    lastSavedPayloadRef.current = JSON.stringify({
      sheets: defaultSheets,
      activeSheetId: INITIAL_INVOICES.id,
      exchangeRate: INITIAL_EXCHANGE_RATE,
      currentDialect,
      sheetViewMode,
      blockedIps: INITIAL_BLOCKED_IPS,
      webhooks: INITIAL_WEBHOOKS,
    });
    setLastSavedTimestamp(null);
  };

  // Handle sheet updates (e.g. adding records, modifying cells, adding columns)
  const handleUpdateSheet = (updatedSheet: SheetModel) => {
    setSheets((prev) =>
      prev.map((s) => (s.id === updatedSheet.id ? updatedSheet : s))
    );
  };

  // Add a brand new sheet manually or via AI
  const handleAddNewSheet = (customName?: string) => {
    const newId = `sheet_${Date.now()}`;
    const name = customName || `خشتەی نوێ ${sheets.length + 1}`;
    const newSheet: SheetModel = {
      id: newId,
      slug: `sheet-${Date.now()}`,
      nameKuSorani: name,
      nameKuBadini: name,
      nameKuKurmanji: name,
      nameAr: name,
      nameEn: name,
      icon: 'FileSpreadsheet',
      category: 'ERP',
      isPublicSeo: false,
      fields: [
        { id: `f_1_${newId}`, key: 'item_name', nameKuSorani: 'ناوی کەرەستە', nameKuBadini: 'ناڤێ کەلۆپەلی', nameKuKurmanji: 'Nav', nameAr: 'الاسم', nameEn: 'Name', type: 'TEXT', required: true },
        { id: `f_2_${newId}`, key: 'price_usd', nameKuSorani: 'نرخ ($)', nameKuBadini: 'بها ($)', nameKuKurmanji: 'Bihayê Dolar ($)', nameAr: 'السعر ($)', nameEn: 'Price ($)', type: 'CURRENCY_USD' },
        { id: `f_3_${newId}`, key: 'price_iqd', nameKuSorani: 'نرخ بە دینار', nameKuBadini: 'بها ب دیناری', nameKuKurmanji: 'Bihayê Dînar', nameAr: 'السعر بالدينار', nameEn: 'Price (IQD)', type: 'FORMULA', formula: '=price_usd * EXCHANGE_RATE' },
      ],
      records: [
        { id: `rec_${Date.now()}_1`, item_name: 'نموونەی یەکەم', price_usd: 100, price_iqd: 100 * exchangeRate }
      ],
    };

    setSheets((prev) => [...prev, newSheet]);
    setActiveSheetId(newId);
  };

  // Toggle public SEO for a sheet
  const handleToggleSheetPublicSeo = (sheetId: string) => {
    setSheets((prev) =>
      prev.map((s) =>
        s.id === sheetId ? { ...s, isPublicSeo: !s.isPublicSeo } : s
      )
    );
  };

  // Unblock IP
  const handleToggleUnblock = (ipId: string) => {
    setBlockedIps((prev) => prev.filter((b) => b.id !== ipId));
  };

  // Add blocked IP
  const handleAddBlockedIp = (ip: string, reason: string) => {
    const newEntry: BlockedIpEntry = {
      id: `blk_${Date.now()}`,
      ip,
      reason,
      attackCount: 1,
      blockedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'BLOCKED',
    };
    setBlockedIps((prev) => [newEntry, ...prev]);
  };

  // One-click instant zip download from navbar
  const handleQuickDownloadZip = async () => {
    setIsDownloadingFastZip(true);
    try {
      await downloadProjectZip();
    } finally {
      setIsDownloadingFastZip(false);
    }
  };

  const activeSheet = sheets.find((s) => s.id === activeSheetId) || sheets[0];

  // If viewing a public shared record via QR code or direct link
  if (publicRecordData) {
    return (
      <PublicRecordView
        data={publicRecordData}
        currentDialect={currentDialect}
        onBackToApp={handleBackFromPublicView}
      />
    );
  }

  const isRtl = DIALECT_LABELS[currentDialect]?.dir === 'rtl';

  return (
    <div 
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Top Navbar */}
      <Navbar
        currentDialect={currentDialect}
        onDialectChange={setCurrentDialect}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        exchangeRate={exchangeRate}
        onExchangeRateChange={setExchangeRate}
        onOpenZipModal={() => setIsZipModalOpen(true)}
        isDownloadingZip={isDownloadingFastZip}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Tab 1: Database Sheets (Spreadsheet Grid & Kanban) */}
        {activeTab === 'sheets' && (
          <div className="space-y-4">
            {/* View Switcher: Grid vs Kanban */}
            <div className="flex items-center justify-between pb-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSheetViewMode('grid')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sheetViewMode === 'grid'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>{getUIText('viewGrid', currentDialect)}</span>
                </button>

                <button
                  onClick={() => setSheetViewMode('kanban')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sheetViewMode === 'kanban'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>{getUIText('viewKanban', currentDialect)}</span>
                </button>
              </div>

              <div className="text-xs text-slate-400 font-mono hidden sm:block">
                ⚡ فۆرمولا و Link & Load بە کاتی ڕاستەقینە کاردەکات
              </div>
            </div>

            {sheetViewMode === 'grid' ? (
              <SpreadsheetView
                sheets={sheets}
                activeSheetId={activeSheetId}
                onSelectSheet={setActiveSheetId}
                onUpdateSheet={handleUpdateSheet}
                onAddNewSheet={() => handleAddNewSheet()}
                currentDialect={currentDialect}
                exchangeRate={exchangeRate}
                webhooks={webhooks}
                onOpenPublicRecordView={handleOpenPublicPreview}
              />
            ) : (
              <KanbanAndAnalyticsView
                sheet={activeSheet}
                currentDialect={currentDialect}
                exchangeRate={exchangeRate}
              />
            )}
          </div>
        )}

        {/* Tab 2: Kurdish AI Agent */}
        {activeTab === 'ai' && (
          <AIAgentView
            currentDialect={currentDialect}
            sheets={sheets}
            exchangeRate={exchangeRate}
            onSheetCreated={(newSheet) => {
              setSheets((prev) => [...prev, newSheet]);
              setActiveSheetId(newSheet.id);
            }}
            onSelectSheet={(sheetId) => {
              setActiveSheetId(sheetId);
              setActiveTab('sheets');
            }}
          />
        )}

        {/* Tab 3: Security & IP Protection WAF */}
        {activeTab === 'security' && (
          <SecurityView
            blockedIps={blockedIps}
            onToggleUnblock={handleToggleUnblock}
            onAddBlockedIp={handleAddBlockedIp}
            currentDialect={currentDialect}
          />
        )}

        {/* Tab 4: Google SEO & Public Portal Engine */}
        {activeTab === 'seo' && (
          <SeoOptimizerView
            sheets={sheets}
            onToggleSheetPublicSeo={handleToggleSheetPublicSeo}
            currentDialect={currentDialect}
          />
        )}

        {/* Tab 5: GitHub Code & ZIP Export Center */}
        {activeTab === 'github' && (
          <ZipExportModal
            isOpen={true}
            onClose={() => setActiveTab('sheets')}
          />
        )}

        {/* Tab 6: Settings Panel with Database Backup & API Integrations */}
        {activeTab === 'settings' && (
          <SettingsView
            sheets={sheets}
            blockedIps={blockedIps}
            exchangeRate={exchangeRate}
            onExchangeRateChange={setExchangeRate}
            currentDialect={currentDialect}
            onDialectChange={setCurrentDialect}
            onResetToDefaults={handleResetToDefaults}
            webhooks={webhooks}
            onUpdateWebhooks={setWebhooks}
          />
        )}
      </main>

      {/* Floating ZIP Modal if triggered from Navbar */}
      {isZipModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative max-w-5xl w-full max-h-[92vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-8">
            <button
              onClick={() => setIsZipModalOpen(false)}
              className="absolute top-4 left-4 sm:top-6 sm:left-6 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              داخستن ✕
            </button>
            <ZipExportModal
              isOpen={isZipModalOpen}
              onClose={() => setIsZipModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Small Auto-Save Toast Notification */}
      {showAutoSaveToast && (
        <div className="fixed bottom-6 left-6 z-50 flex items-center gap-3 bg-slate-900/95 border border-emerald-500/60 text-white px-3.5 py-2.5 rounded-2xl shadow-2xl shadow-black/80 backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-300 pointer-events-none">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="flex flex-col text-right">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>پاشەکەوتکرا (Auto-Saved)</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              داتا و ڕێکخستنەکان لە localStorage نوێکرانەوە {lastSavedTimestamp ? `• ${lastSavedTimestamp}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/80 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span>ماجیک (Magic) - باشترین پلاتفۆرمی بنکەی داتا بێ کۆدنوسین و بەڕێوەبردن بۆ کوردستان</span>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Auto-Save: 5s {lastSavedTimestamp ? `(${lastSavedTimestamp})` : ''}</span>
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <button onClick={() => setActiveTab('settings')} className="text-amber-400 hover:underline cursor-pointer flex items-center gap-1">
              <span>پاشەکەوتکردن (Backup SQL)</span>
            </button>
            <span>•</span>
            <button onClick={() => setIsZipModalOpen(true)} className="text-emerald-400 hover:underline cursor-pointer">
              داگرتنی ZIP
            </button>
            <span>•</span>
            <a href="https://github.com/new" target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline">
              بڵاوکردنەوە لە GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
