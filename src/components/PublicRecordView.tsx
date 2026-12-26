import React, { useState } from 'react';
import { DecodedPublicRecord, formatFieldValue } from '../lib/qrShareHelper';
import { Dialect } from '../types';
import { 
  ShieldCheck, 
  Printer, 
  Share2, 
  Copy, 
  Check, 
  ArrowRight, 
  ArrowLeft, 
  FileText, 
  Calendar, 
  Building2, 
  CheckCircle2, 
  Layers, 
  QrCode,
  ExternalLink,
  Sparkles
} from 'lucide-react';

interface PublicRecordViewProps {
  data: DecodedPublicRecord;
  currentDialect: Dialect;
  onBackToApp: () => void;
}

export const PublicRecordView: React.FC<PublicRecordViewProps> = ({
  data,
  currentDialect,
  onBackToApp,
}) => {
  const [copied, setCopied] = useState(false);

  const isRtl = currentDialect !== 'en' && currentDialect !== 'ku_kurmanji';

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (e) {
      console.warn('Copy failed', e);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Find primary title if exists
  const raw = data.rawRecord || {};
  const primaryTitle = 
    raw.inv_number || 
    raw.customer_name || 
    raw.item_name || 
    raw.title || 
    `تۆمار #${data.recordId}`;

  // Find status if any
  const statusField = data.fields.find(
    (f) => f.key === 'status' || f.key.includes('status') || f.type === 'STATUS'
  );
  const statusFormatted = statusField ? formatFieldValue(statusField.value, 'STATUS') : null;

  return (
    <div 
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Top Navbar */}
      <header className="bg-slate-900/90 border-b border-slate-800 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToApp}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-xl transition-all cursor-pointer border border-slate-700"
            >
              {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>گەڕانەوە بۆ داتابەیس (Open Database)</span>
            </button>

            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>بەڵگەنامەی پشتڕاستکراوی گشتی</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border border-slate-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-indigo-400" />}
              <span>{copied ? 'کۆپیکرا!' : 'هاوبەشکردن'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>چاپکردن (Print)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        {/* Verification Banner */}
        <div className="bg-gradient-to-r from-indigo-950/70 via-slate-900 to-emerald-950/70 border border-indigo-500/30 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 rounded-2xl shadow-inner">
                <QrCode className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xs text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>داتای بەڵگەنامەی فەرمی لەڕێگەی QR Code</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white mt-0.5">
                  {primaryTitle}
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  خشتە: <span className="text-slate-200 font-semibold">{data.sheetTitleKu}</span> ({data.sheetTitleEn})
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1.5">
              {statusFormatted && (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-sm ${statusFormatted.statusColor}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {statusFormatted.display}
                </span>
              )}
              <span className="text-[11px] font-mono text-slate-400 bg-slate-950/70 px-2.5 py-1 rounded-xl border border-slate-800">
                ناسنامەی تۆمار: #{data.recordId}
              </span>
            </div>
          </div>
        </div>

        {/* Detailed Record Data Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>وردەکاری تەواوی کێڵگەکان (Record Data Fields)</span>
            </h2>
            <span className="text-xs text-slate-500 font-mono">
              بەرواری بەڵگە: {new Date(data.createdAt).toLocaleDateString()}
            </span>
          </div>

          {/* Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.fields.map((f) => {
              const formatted = formatFieldValue(f.value, f.type);
              return (
                <div 
                  key={f.key} 
                  className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800/80 hover:border-slate-700 transition-colors"
                >
                  <div className="text-xs font-medium text-slate-400 mb-1 flex items-center justify-between">
                    <span>{f.label}</span>
                    <span className="text-[10px] font-mono text-slate-600 bg-slate-900 px-1.5 py-0.5 rounded">
                      {f.key}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-white break-words">
                    {formatted.isStatus ? (
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs border ${formatted.statusColor}`}>
                        {formatted.display}
                      </span>
                    ) : (
                      <span className={f.type.startsWith('CURRENCY') ? 'font-mono text-emerald-400 text-base font-bold' : ''}>
                        {formatted.display}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Verification Watermark */}
          <div className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>ئەم تۆمارە ڕاستەوخۆ لەڕێگەی ماجیک ERP و بە کۆدی QR بە فەرمی هاوبەشکراوە.</span>
            </div>

            <div className="text-[11px] font-mono text-slate-600">
              System ID: {data.sheetId}:{data.recordId}
            </div>
          </div>
        </div>

        {/* Back action card */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            دەتەوێت دەستکاری بکەیت یان خشتەکە لە سیستمەکەدا بکەیتەوە؟
          </span>
          <button
            onClick={onBackToApp}
            className="flex items-center gap-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            <span>کردنەوەی خشتەی سەرەکی</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 border-t border-slate-900 text-center text-xs text-slate-600">
        ماجیک (Magic Database & ERP Platform) • سیستەمی بنکەی داتای بێ کۆد و ڕەمزی QR بۆ کار
      </footer>
    </div>
  );
};
