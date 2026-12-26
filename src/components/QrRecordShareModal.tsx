import React, { useState, useEffect, useRef } from 'react';
import { SheetModel, SheetRecord, Dialect } from '../types';
import { generateQrDataUrl } from '../lib/qrGenerator';
import { generatePublicRecordUrl, formatFieldValue } from '../lib/qrShareHelper';
import { 
  QrCode, 
  X, 
  Copy, 
  Check, 
  Download, 
  ExternalLink, 
  Printer, 
  ShieldCheck, 
  Eye, 
  Share2,
  Sparkles,
  Layers,
  Calendar,
  CheckCircle2
} from 'lucide-react';

interface QrRecordShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  sheet: SheetModel;
  record: SheetRecord | null;
  currentDialect: Dialect;
  exchangeRate?: number;
  onOpenPublicView?: (url: string) => void;
}

export const QrRecordShareModal: React.FC<QrRecordShareModalProps> = ({
  isOpen,
  onClose,
  sheet,
  record,
  currentDialect,
  exchangeRate = 1500,
  onOpenPublicView,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [qrColorMode, setQrColorMode] = useState<'standard' | 'dark' | 'brand'>('standard');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !record) return null;

  const publicUrl = generatePublicRecordUrl(sheet, record);

  // Generate QR code whenever record or color mode changes
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    const darkColor = 
      qrColorMode === 'dark' ? '#090d16' : 
      qrColorMode === 'brand' ? '#4f46e5' : '#0f172a';

    const lightColor = '#ffffff';

    generateQrDataUrl(publicUrl, {
      width: 400,
      margin: 2,
      color: {
        dark: darkColor,
        light: lightColor,
      },
    })
      .then((url) => {
        if (isMounted) {
          setQrDataUrl(url);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to generate QR:', err);
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [publicUrl, qrColorMode]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(publicUrl);
      } else {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = publicUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      console.warn('Clipboard copy failed:', err);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    const recordIdentifier = String(record.id || 'record').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `QR_${sheet.slug || sheet.id}_${recordIdentifier}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrintLabel = () => {
    window.print();
  };

  const recordTitle = 
    record.customer_name || 
    record.item_name || 
    record.inv_number || 
    record.title || 
    `تۆماری #${record.id}`;

  const isRtl = currentDialect !== 'en' && currentDialect !== 'ku_kurmanji';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div 
        className="relative max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-7 overflow-hidden text-slate-100"
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Glow ambient background effect */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  {currentDialect === 'ar' || currentDialect === 'ar_iraqi'
                    ? 'رمز QR والمشاركة العامة للسجل'
                    : currentDialect === 'en'
                    ? 'Row QR Code & Public Share'
                    : 'ڕەمزی QR و هاوبەشکردنی گشتی تۆمار'}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-mono border border-indigo-500/30">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  Verified Link
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {currentDialect === 'ar' || currentDialect === 'ar_iraqi'
                  ? 'امسح الرمز بكاميرا أي هاتف أو شارك الرابط للوصول إلى هذا السجل مباشرة'
                  : currentDialect === 'en'
                  ? 'Scan with any phone camera or share the public link to view this verified record'
                  : 'لەڕێگەی کامێرای هەر مۆبایلێکەوە سکان بکە بۆ بینینی پەڕەی گشتی تۆمارەکە'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Body Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 relative z-10">
          {/* Left Column: QR Code Display & Quick Actions */}
          <div className="md:col-span-5 flex flex-col items-center">
            {/* QR Card Frame */}
            <div 
              ref={printRef}
              className="bg-white p-4 rounded-3xl shadow-xl flex flex-col items-center justify-center border-4 border-slate-800 w-full max-w-[240px] aspect-square relative group"
            >
              {isLoading ? (
                <div className="animate-spin text-indigo-600 p-8">
                  <Sparkles className="w-8 h-8" />
                </div>
              ) : qrDataUrl ? (
                <>
                  <img
                    src={qrDataUrl}
                    alt="Row QR Code"
                    className="w-full h-full object-contain select-none"
                  />
                  {/* Subtle watermarked label */}
                  <div className="absolute bottom-1 text-[9px] font-bold text-slate-800 tracking-wider uppercase font-mono">
                    Magic ERP Verified
                  </div>
                </>
              ) : (
                <div className="text-slate-400 text-xs">Generating QR...</div>
              )}
            </div>

            {/* QR Style Options */}
            <div className="flex items-center gap-1.5 mt-3 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setQrColorMode('standard')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all cursor-pointer ${
                  qrColorMode === 'standard' 
                    ? 'bg-slate-800 text-white shadow' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => setQrColorMode('brand')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all cursor-pointer ${
                  qrColorMode === 'brand' 
                    ? 'bg-indigo-600 text-white shadow' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Indigo
              </button>
              <button
                type="button"
                onClick={() => setQrColorMode('dark')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all cursor-pointer ${
                  qrColorMode === 'dark' 
                    ? 'bg-slate-800 text-white shadow' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Deep Dark
              </button>
            </div>

            {/* Download & Print Buttons */}
            <div className="grid grid-cols-2 gap-2 w-full mt-3">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border border-slate-700"
                title="داگرتنی وێنەی ڕەمزی QR"
              >
                <Download className="w-3.5 h-3.5 text-indigo-400" />
                <span>داگرتنی PNG</span>
              </button>

              <button
                type="button"
                onClick={handlePrintLabel}
                className="flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border border-slate-700"
                title="چاپکردنی لەیبڵ یان کارتی داتا"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-400" />
                <span>چاپکردنی لەیبڵ</span>
              </button>
            </div>
          </div>

          {/* Right Column: Record Data Preview & Share Link */}
          <div className="md:col-span-7 flex flex-col justify-between space-y-4">
            {/* Record Summary Badge */}
            <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1.5 font-medium">
                  <Layers className="w-3.5 h-3.5 text-indigo-400" />
                  {sheet.nameKuSorani || sheet.nameEn}
                </span>
                <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                  ID: {record.id}
                </span>
              </div>

              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>{recordTitle}</span>
              </div>

              {/* Key Attributes preview */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/60 text-xs">
                {sheet.fields.slice(0, 4).map((f) => {
                  const val = record[f.key];
                  const formatted = formatFieldValue(val, f.type, exchangeRate);
                  return (
                    <div key={f.id} className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                      <div className="text-[10px] text-slate-400 truncate font-medium">
                        {f.nameKuSorani || f.key}
                      </div>
                      <div className="mt-0.5 font-semibold truncate text-slate-200">
                        {formatted.isStatus ? (
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] border ${formatted.statusColor}`}>
                            {formatted.display}
                          </span>
                        ) : (
                          formatted.display
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Public Share URL Box */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span>بەستەری گشتی بەڵگەنامە (Public Share URL):</span>
                {copied && (
                  <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
                    <Check className="w-3 h-3" /> کۆپیکرا!
                  </span>
                )}
              </label>

              <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-2xl p-1.5 focus-within:border-indigo-500 transition-colors">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="w-full bg-transparent text-slate-300 text-xs font-mono px-2 py-1 outline-none select-all truncate"
                />

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30'
                  }`}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'کۆپیکرا' : 'کۆپیکردن'}</span>
                </button>
              </div>
            </div>

            {/* Live Preview / External Link Button */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onOpenPublicView) {
                    onOpenPublicView(publicUrl);
                  } else {
                    window.open(publicUrl, '_blank');
                  }
                }}
                className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-4 py-2.5 rounded-2xl text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>
                  {currentDialect === 'ar' || currentDialect === 'ar_iraqi'
                    ? 'معاينة العرض العام المباشر'
                    : currentDialect === 'en'
                    ? 'Preview Public Record View'
                    : 'پێشبینینی پەڕەی گشتی ڕاستەوخۆ'}
                </span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>ئەم بەستەرە لە هەموو مۆبایل و براوسەرێک بە تەواوی ئیش دەکات</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white px-3 py-1 rounded-lg transition-colors cursor-pointer"
          >
            داخستن
          </button>
        </div>
      </div>
    </div>
  );
};
