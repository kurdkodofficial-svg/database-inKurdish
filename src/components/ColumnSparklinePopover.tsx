import React, { useState, useEffect, useRef, useMemo } from 'react';
import { FieldDefinition, SheetRecord, Dialect } from '../types';
import { getFieldName } from '../data/translations';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  Tooltip,
  YAxis,
  XAxis,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  X,
  Activity,
  Copy,
  Check,
} from 'lucide-react';

export interface ColumnSparklinePopoverProps {
  field: FieldDefinition;
  records: SheetRecord[];
  dialect: Dialect;
  exchangeRate: number;
  position: { top: number; left: number };
  onClose: () => void;
}

export const ColumnSparklinePopover: React.FC<ColumnSparklinePopoverProps> = ({
  field,
  records,
  dialect,
  exchangeRate,
  position,
  onClose,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [chartType, setChartType] = useState<'area' | 'bar' | 'line'>('area');
  const [copied, setCopied] = useState(false);

  // Close on Escape or click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Adjust position so it doesn't overflow viewport
  const adjustedStyle = useMemo(() => {
    const popoverWidth = 350;
    const popoverHeight = 310;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = position.left;
    let top = position.top;

    if (left + popoverWidth > viewportWidth - 16) {
      left = Math.max(16, viewportWidth - popoverWidth - 16);
    }
    if (left < 16) {
      left = 16;
    }

    if (top + popoverHeight > viewportHeight - 16) {
      // Flip above if not enough space below
      top = Math.max(16, position.top - popoverHeight - 36);
    }

    return {
      top: `${top}px`,
      left: `${left}px`,
    };
  }, [position]);

  // Parse numeric values and compute summary statistics
  const { chartData, count, sum, avg, min, max, minRecord, maxRecord, trendPercent } = useMemo(() => {
    const parsedData: Array<{
      index: number;
      rowNum: number;
      label: string;
      value: number;
      raw: any;
    }> = [];

    records.forEach((row, idx) => {
      const raw = row[field.key];
      let num: number | null = null;

      if (typeof raw === 'number') {
        num = raw;
      } else if (raw !== undefined && raw !== null && raw !== '') {
        const cleaned = String(raw).replace(/[^0-9.-]/g, '');
        const parsed = parseFloat(cleaned);
        if (!isNaN(parsed)) {
          num = parsed;
        }
      }

      if (num !== null) {
        const identifier = String(
          row.inv_number ||
          row.customer_name ||
          row.item_name ||
          row.title ||
          row.name ||
          row.sku ||
          `#${idx + 1}`
        );

        parsedData.push({
          index: parsedData.length + 1,
          rowNum: idx + 1,
          label: identifier,
          value: num,
          raw,
        });
      }
    });

    if (parsedData.length === 0) {
      return {
        chartData: [],
        count: 0,
        sum: 0,
        avg: 0,
        min: 0,
        max: 0,
        minRecord: null,
        maxRecord: null,
        trendPercent: 0,
      };
    }

    let totalSum = 0;
    let minVal = parsedData[0].value;
    let maxVal = parsedData[0].value;
    let minRec = parsedData[0];
    let maxRec = parsedData[0];

    parsedData.forEach((d) => {
      totalSum += d.value;
      if (d.value < minVal) {
        minVal = d.value;
        minRec = d;
      }
      if (d.value > maxVal) {
        maxVal = d.value;
        maxRec = d;
      }
    });

    const average = totalSum / parsedData.length;

    // Trend calculation: first data point to last data point
    const firstVal = parsedData[0].value;
    const lastVal = parsedData[parsedData.length - 1].value;
    let trend = 0;
    if (parsedData.length > 1) {
      if (firstVal !== 0) {
        trend = ((lastVal - firstVal) / Math.abs(firstVal)) * 100;
      } else if (lastVal > 0) {
        trend = 100;
      }
    }

    return {
      chartData: parsedData,
      count: parsedData.length,
      sum: totalSum,
      avg: average,
      min: minVal,
      max: maxVal,
      minRecord: minRec,
      maxRecord: maxRec,
      trendPercent: trend,
    };
  }, [records, field.key]);

  const fieldDisplayName = getFieldName(field, dialect);

  // Format value according to column type
  const formatVal = (val: number): string => {
    if (field.type === 'CURRENCY_USD') {
      return `$${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }
    if (field.type === 'CURRENCY_IQD') {
      return `${Math.round(val).toLocaleString()} IQD`;
    }
    return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  // Copy summary stats to clipboard
  const handleCopyStats = () => {
    const text = `${fieldDisplayName} (${field.type}) Stats:
Total Records: ${count}
Total Sum: ${formatVal(sum)}
Average: ${formatVal(avg)}
Min: ${formatVal(min)} (${minRecord?.label || ''})
Max: ${formatVal(max)} (${maxRecord?.label || ''})
Trend: ${trendPercent >= 0 ? '+' : ''}${trendPercent.toFixed(1)}%`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isUp = trendPercent > 0.05;
  const isDown = trendPercent < -0.05;
  const trendColor = isUp ? 'text-emerald-400' : isDown ? 'text-rose-400' : 'text-slate-400';
  const strokeColor = isUp ? '#10b981' : isDown ? '#f43f5e' : '#6366f1';
  const fillColor = isUp ? '#10b981' : isDown ? '#f43f5e' : '#6366f1';

  return (
    <div
      ref={popoverRef}
      style={adjustedStyle}
      className="fixed z-50 w-88 max-w-[95vw] bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-4 text-slate-100 animate-in fade-in zoom-in-95 duration-150 select-none text-right"
      dir={dialect === 'en' || dialect === 'ku_kurmanji' ? 'ltr' : 'rtl'}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-white truncate max-w-[170px]">
                {fieldDisplayName}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700/60 text-slate-400">
                {field.type === 'CURRENCY_USD'
                  ? '$ USD'
                  : field.type === 'CURRENCY_IQD'
                  ? 'IQD'
                  : field.type === 'FORMULA'
                  ? 'fx Formula'
                  : 'Number'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {dialect === 'en'
                ? `Sparkline Analysis (${count} records)`
                : dialect === 'ar'
                ? `تحليل البيانات البياني (${count} سجل)`
                : `شیکاریی هێڵکاری (${count} تۆمار)`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleCopyStats}
            title={dialect === 'en' ? 'Copy Summary' : 'لەبەرگرتنەوەی شیکاری'}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        {/* Average */}
        <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="text-[10px] text-slate-400 flex items-center justify-between">
            <span>{dialect === 'en' ? 'Average' : dialect === 'ar' ? 'المتوسط' : 'ناوەند (Avg)'}</span>
            <span className="text-[9px] font-mono text-slate-500">μ</span>
          </div>
          <div className="text-sm font-black font-mono text-indigo-300 mt-0.5 truncate">
            {formatVal(avg)}
          </div>
        </div>

        {/* Sum / Total */}
        <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="text-[10px] text-slate-400 flex items-center justify-between">
            <span>{dialect === 'en' ? 'Total Sum' : dialect === 'ar' ? 'المجموع' : 'کۆی گشتی (Sum)'}</span>
            <span className="text-[9px] font-mono text-slate-500">Σ</span>
          </div>
          <div className="text-sm font-black font-mono text-emerald-400 mt-0.5 truncate">
            {formatVal(sum)}
          </div>
        </div>

        {/* Min & Max Range */}
        <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="text-[10px] text-slate-400">
            {dialect === 'en' ? 'Min / Max' : dialect === 'ar' ? 'الأدنى / الأقصى' : 'کەمترین / زۆرترین'}
          </div>
          <div className="text-[11px] font-mono text-slate-200 mt-0.5 truncate">
            <span className="text-rose-300">{formatVal(min)}</span>
            <span className="text-slate-600 mx-1">→</span>
            <span className="text-emerald-300">{formatVal(max)}</span>
          </div>
        </div>

        {/* Trend Direction */}
        <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="text-[10px] text-slate-400">
            {dialect === 'en' ? 'Row Trend' : dialect === 'ar' ? 'المسار الزمني' : 'ڕەوتی گۆڕانکاری'}
          </div>
          <div className={`text-xs font-bold font-mono mt-0.5 flex items-center gap-1 ${trendColor}`}>
            {isUp ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : isDown ? (
              <TrendingDown className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3.5 h-3.5" />
            )}
            <span>
              {trendPercent >= 0 ? '+' : ''}
              {trendPercent.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Sparkline Chart & View Selector */}
      <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/90 mb-2">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
            {dialect === 'en' ? 'Column Sparkline' : 'هێڵکاریی ستوون (Sparkline)'}
          </span>
          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[10px]">
            <button
              onClick={() => setChartType('area')}
              className={`px-1.5 py-0.5 rounded ${
                chartType === 'area' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Area
            </button>
            <button
              onClick={() => setChartType('line')}
              className={`px-1.5 py-0.5 rounded ${
                chartType === 'line' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Line
            </button>
            <button
              onClick={() => setChartType('bar')}
              className={`px-1.5 py-0.5 rounded ${
                chartType === 'bar' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Bar
            </button>
          </div>
        </div>

        {/* Recharts Container */}
        {chartData.length > 0 ? (
          <div className="w-full h-24">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'area' ? (
                <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`sparklineGrad-${field.id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={fillColor} stopOpacity={0.45} />
                      <stop offset="95%" stopColor={fillColor} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={['auto', 'auto']} />
                  <XAxis hide dataKey="index" />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="bg-slate-950/95 border border-slate-700/80 rounded-lg p-2 text-xs shadow-xl text-right font-sans">
                            <div className="text-[10px] text-slate-400">
                              تۆمار #{item.rowNum} - {item.label}
                            </div>
                            <div className="font-bold text-white font-mono mt-0.5 text-xs">
                              {formatVal(item.value)}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={strokeColor}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill={`url(#sparklineGrad-${field.id})`}
                    dot={chartData.length <= 15 ? { r: 2.5, fill: strokeColor } : false}
                    activeDot={{ r: 4, fill: '#ffffff', stroke: strokeColor, strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : chartType === 'line' ? (
                <LineChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <YAxis hide domain={['auto', 'auto']} />
                  <XAxis hide dataKey="index" />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="bg-slate-950/95 border border-slate-700/80 rounded-lg p-2 text-xs shadow-xl text-right font-sans">
                            <div className="text-[10px] text-slate-400">
                              تۆمار #{item.rowNum} - {item.label}
                            </div>
                            <div className="font-bold text-white font-mono mt-0.5 text-xs">
                              {formatVal(item.value)}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={strokeColor}
                    strokeWidth={2}
                    dot={chartData.length <= 15 ? { r: 2.5, fill: strokeColor } : false}
                    activeDot={{ r: 4, fill: '#ffffff', stroke: strokeColor, strokeWidth: 2 }}
                  />
                </LineChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <YAxis hide domain={['auto', 'auto']} />
                  <XAxis hide dataKey="index" />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="bg-slate-950/95 border border-slate-700/80 rounded-lg p-2 text-xs shadow-xl text-right font-sans">
                            <div className="text-[10px] text-slate-400">
                              تۆمار #{item.rowNum} - {item.label}
                            </div>
                            <div className="font-bold text-white font-mono mt-0.5 text-xs">
                              {formatVal(item.value)}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="value" fill={fillColor} radius={[3, 3, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500">
            {dialect === 'en'
              ? 'No numeric values found in this column'
              : 'هیچ داتایەکی ژمارەیی لەم ستوونەدا نەدۆزرایەوە'}
          </div>
        )}
      </div>

      {/* Quick Footnote: High & Low row identifiers */}
      {chartData.length > 1 && maxRecord && minRecord && (
        <div className="text-[10px] text-slate-400 flex items-center justify-between px-1">
          <span className="truncate max-w-[150px]">
            🔺 <strong className="text-slate-300">بەرزترین:</strong> {maxRecord.label} ({formatVal(maxRecord.value)})
          </span>
          <span className="truncate max-w-[150px]">
            🔻 <strong className="text-slate-300">نزمترین:</strong> {minRecord.label} ({formatVal(minRecord.value)})
          </span>
        </div>
      )}
    </div>
  );
};
