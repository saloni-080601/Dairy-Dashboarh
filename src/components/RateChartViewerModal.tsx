import React, { useEffect, useState } from 'react';
import {
  DEFAULT_COW_RATE_CHART,
  DEFAULT_BUFFALO_RATE_CHART,
  getStoredCowChart,
  saveStoredCowChart,
  getStoredBuffaloChart,
  saveStoredBuffaloChart
} from '../lib/rateChartData';
import { Table, X, Save, RotateCcw, Check, Info } from 'lucide-react';
import { fetchRateCharts, saveRateCharts } from '../lib/supabase';
import Tesseract from 'tesseract.js';

interface RateChartViewerModalProps {
  onClose: () => void;
  onSaved?: () => void;
}

export const RateChartViewerModal: React.FC<RateChartViewerModalProps> = ({ onClose, onSaved }) => {
  const [activeTab, setActiveTab] = useState<'cow' | 'buffalo'>('cow');
  const [cowChart, setCowChart] = useState(getStoredCowChart());
  const [buffaloChart, setBuffaloChart] = useState(getStoredBuffaloChart());
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [chartMessage, setChartMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetchRateCharts().then(({ charts, error, hasChart }) => {
      if (!active) return;
      setCowChart(charts.cow);
      setBuffaloChart(charts.buffalo);
      if (error) setChartMessage(`Showing saved device data. Supabase: ${error}`);
      else if (!hasChart) setChartMessage('Showing the default rate chart. Import a chart or edit rates, then save to set this farm’s chart.');
    });
    return () => { active = false; };
  }, []);

  const clrRows = [25, 26, 27, 28, 29, 30];

  // Both charts include the shared 5.6–8.0 rates; each type is selected manually.
  const cowFats: string[] = [];
  for (let f = 3.2; f <= 8.05; f += 0.1) {
    cowFats.push(f.toFixed(1));
  }

  const buffaloFats: string[] = [];
  for (let f = 5.5; f <= 10.05; f += 0.1) {
    buffaloFats.push(f.toFixed(1));
  }

  const handleCellChange = (
    type: 'cow' | 'buffalo',
    clr: number,
    fat: string,
    valStr: string
  ) => {
    const val = parseFloat(valStr) || 0;
    if (type === 'cow') {
      setCowChart(prev => ({
        ...prev,
        [clr]: {
          ...(prev[clr] || {}),
          [fat]: val
        }
      }));
    } else {
      setBuffaloChart(prev => ({
        ...prev,
        [clr]: {
          ...(prev[clr] || {}),
          [fat]: val
        }
      }));
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setChartMessage('');
    saveStoredCowChart(cowChart);
    saveStoredBuffaloChart(buffaloChart);
    const result = await saveRateCharts({ cow: cowChart, buffalo: buffaloChart });
    setIsSaving(false);
    if (!result.success) {
      setChartMessage(result.error || 'Supabase save failed. Chart was saved on this device.');
      return;
    }
    setSaveSuccess(true);
    onSaved?.();
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleResetDefaults = async () => {
    if (confirm('Reset the chart to the official default rates?')) {
      setCowChart(DEFAULT_COW_RATE_CHART);
      setBuffaloChart(DEFAULT_BUFFALO_RATE_CHART);
      saveStoredCowChart(DEFAULT_COW_RATE_CHART);
      saveStoredBuffaloChart(DEFAULT_BUFFALO_RATE_CHART);
      const result = await saveRateCharts({ cow: DEFAULT_COW_RATE_CHART, buffalo: DEFAULT_BUFFALO_RATE_CHART });
      if (!result.success) {
        setChartMessage(result.error || 'Defaults saved on this device, but Supabase could not be updated.');
        return;
      }
      if (onSaved) onSaved();
      alert('Default Rate Chart restored successfully!');
    }
  };

  const handleImportImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setChartMessage('Choose a PNG, JPG, or other image file.');
      return;
    }
    setIsImporting(true);
    setChartMessage('Reading rate chart image…');
    let worker: Awaited<ReturnType<typeof Tesseract.createWorker>> | undefined;
    try {
      const image = await createImageBitmap(file);
      const imageWidth = image.width;
      const imageHeight = image.height;
      image.close();

      worker = await Tesseract.createWorker('eng', 1, {
        logger: status => {
          if (status.status === 'recognizing text') setChartMessage(`Reading chart image… ${Math.round(status.progress * 100)}%`);
        },
      });
      await worker.setParameters({
        tessedit_char_whitelist: '0123456789.',
        tessedit_pageseg_mode: Tesseract.PSM.SPARSE_TEXT,
      });
      const { data } = await worker.recognize(file, {}, { blocks: true });
      const words = (data.blocks ?? [])
        .flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines.flatMap(line => line.words)))
        .filter(word => word.confidence >= 25);
      const numberValue = (text: string) => {
        const normalized = text.replace(',', '.').replace(/[^0-9.]/g, '');
        if (!normalized || (normalized.match(/\./g)?.length ?? 0) > 1) return null;
        const value = Number(normalized);
        return Number.isFinite(value) ? value : null;
      };
      const centerX = (word: typeof words[number]) => (word.bbox.x0 + word.bbox.x1) / 2;
      const centerY = (word: typeof words[number]) => (word.bbox.y0 + word.bbox.y1) / 2;
      type OCRWord = typeof words[number];
      const fatHeaders = words.filter(word => {
        const value = numberValue(word.text);
        return value != null && value >= 3 && value <= 10.5 && /^\d+[.]\d$/.test(word.text.trim()) && centerY(word) < imageHeight * 0.7;
      }).sort((a, b) => centerY(a) - centerY(b));
      const headerGroups: OCRWord[][] = [];
      for (const word of fatHeaders) {
        const last = headerGroups[headerGroups.length - 1];
        const meanY = last ? last.reduce((sum, item) => sum + centerY(item), 0) / last.length : 0;
        if (!last || Math.abs(centerY(word) - meanY) > imageHeight * 0.025) headerGroups.push([word]);
        else last.push(word);
      }

      const clrLabels = words.flatMap(word => {
        const value = numberValue(word.text);
        return value != null && Number.isInteger(value) && value >= 25 && value <= 30 && centerX(word) < imageWidth * 0.16 && centerY(word) < imageHeight * 0.75
          ? [{ clr: value, y: centerY(word) }]
          : [];
      }).sort((a, b) => a.y - b.y);
      const rowGroups: Array<Array<{ clr: number; y: number }>> = [];
      for (const label of clrLabels) {
        const last = rowGroups[rowGroups.length - 1];
        const previous = last?.[last.length - 1];
        if (!last || !previous || label.clr !== previous.clr + 1 || label.y - previous.y > imageHeight * 0.045) rowGroups.push([label]);
        else last.push(label);
      }

      const medianGap = (positions: number[]) => {
        const sorted = positions.slice().sort((a, b) => a - b);
        const gaps = sorted.slice(1).map((position, index) => position - sorted[index]).filter(gap => gap > 0);
        return gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
      };
      const imported: Array<{ type: 'cow' | 'buffalo'; clr: number; fat: string; rate: number }> = [];
      for (const headerGroup of headerGroups) {
        const byFat = new Map<number, OCRWord>();
        for (const word of headerGroup) {
          const fat = numberValue(word.text);
          if (fat != null && (!byFat.has(fat) || word.confidence > (byFat.get(fat)?.confidence ?? 0))) byFat.set(fat, word);
        }
        const headers = [...byFat.entries()].map(([fat, word]) => ({ fat: fat.toFixed(1), x: centerX(word) })).sort((a, b) => a.x - b.x);
        if (headers.length < 2) continue;
        const headerY = headerGroup.reduce((sum, word) => sum + centerY(word), 0) / headerGroup.length;
        const rowGroup = rowGroups.filter(group => group[0].y > headerY).sort((a, b) => a[0].y - b[0].y)[0];
        if (!rowGroup || rowGroup.length < 4) continue;
        const firstFat = Number(headers[0].fat);
        const lastFat = Number(headers[headers.length - 1].fat);
        const type: 'cow' | 'buffalo' = firstFat >= 8 ? 'buffalo' : lastFat <= 8 ? 'cow' : activeTab;
        const xLimit = medianGap(headers.map(header => header.x)) * 0.58 || imageWidth * 0.025;
        const yLimit = medianGap(rowGroup.map(row => row.y)) * 0.58 || imageHeight * 0.015;
        for (const word of words) {
          const rate = numberValue(word.text);
          const x = centerX(word);
          const y = centerY(word);
          if (rate == null || rate < 5 || rate > 200 || x < headers[0].x - xLimit || x > headers[headers.length - 1].x + xLimit) continue;
          const header = headers.reduce((best, item) => Math.abs(item.x - x) < Math.abs(best.x - x) ? item : best);
          const row = rowGroup.reduce((best, item) => Math.abs(item.y - y) < Math.abs(best.y - y) ? item : best);
          if (Math.abs(header.x - x) <= xLimit && Math.abs(row.y - y) <= yLimit) imported.push({ type, clr: row.clr, fat: header.fat, rate });
        }
      }
      const uniqueRates = new Map(imported.map(cell => [`${cell.type}|${cell.clr}|${cell.fat}`, cell]));
      const cowRates = [...uniqueRates.values()].filter(cell => cell.type === 'cow');
      const buffaloRates = [...uniqueRates.values()].filter(cell => cell.type === 'buffalo');
      if (!cowRates.length && !buffaloRates.length) throw new Error('Could not read a rate table. Use a clear image with Fat headings and CLR rows.');
      const update = (chart: typeof cowChart, rates: typeof imported) => {
        const next = Object.fromEntries(Object.entries(chart).map(([clr, row]) => [clr, { ...row }])) as typeof cowChart;
        for (const cell of rates) next[cell.clr] = { ...(next[cell.clr] ?? {}), [cell.fat]: cell.rate };
        return next;
      };
      if (cowRates.length) setCowChart(update(DEFAULT_COW_RATE_CHART, cowRates));
      if (buffaloRates.length) setBuffaloChart(update(DEFAULT_BUFFALO_RATE_CHART, buffaloRates));
      setChartMessage(`Read ${cowRates.length} cow and ${buffaloRates.length} buffalo rates. Review both charts, then select Save Chart.`);
    } catch (error) {
      setChartMessage(error instanceof Error ? error.message : 'Could not read this rate chart image.');
    } finally {
      if (worker) await worker.terminate();
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-ink-200">

        {/* Modal Header */}
        <div className="px-6 py-4 bg-ink-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-500/20 text-sky-300">
              <Table className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base tracking-tight flex items-center gap-2">
                <span>Milk rate chart (cow and buffalo)</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-pooja-500/20 text-pooja-300 border border-pooja-500/30">
                  Active Formula
                </span>
              </h3>
              <p className="text-xs text-ink-300">
                Formula: SNF = (CLR/4) + (0.2 × Fat) + 0.7 | Fat (1 decimal), CLR (25-30)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetDefaults}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
              title="Reset to initial values"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>

            <button
              onClick={handleSave}
              disabled={isSaving || isImporting}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-pooja-600 hover:bg-pooja-700 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-60"
            >
              {saveSuccess ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{isSaving ? 'Saving…' : saveSuccess ? 'Saved!' : 'Save Chart'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-ink-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Animal Selector Tabs */}
        <div className="flex items-center justify-between px-6 py-3 bg-ink-100 border-b border-ink-200 shrink-0">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('cow')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'cow'
                  ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                  : 'bg-white text-ink-700 hover:bg-ink-50 border border-ink-200'
              }`}
            >
              <span>Cow rate chart</span>
            </button>

            <button
              onClick={() => setActiveTab('buffalo')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'buffalo'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                  : 'bg-white text-ink-700 hover:bg-ink-50 border border-ink-200'
              }`}
            >
              <span>Buffalo rate chart</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50 ${isImporting ? 'pointer-events-none opacity-60' : ''}`}>
              {isImporting ? 'Importing image…' : 'Import rate chart image'}
              <input type="file" accept="image/*" className="hidden" disabled={isImporting} onChange={event => {
                const file = event.currentTarget.files?.[0];
                if (file) void handleImportImage(file);
                event.currentTarget.value = '';
              }} />
            </label>
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-ink-500"><Info className="h-3.5 w-3.5 text-sky-600" />Edit cells or import an image</span>
          </div>
        </div>

        {/* Matrix Table Container */}
        <div className="flex-1 overflow-auto p-4 bg-ink-50">
          {chartMessage && <p role="status" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{chartMessage}</p>}
          <div className="border border-ink-300 rounded-xl bg-white overflow-x-auto shadow-xs">
            {activeTab === 'cow' ? (
              <table className="w-full text-xs text-center border-collapse">
                <thead className="bg-amber-100/70 text-amber-950 font-bold sticky top-0 border-b border-amber-300">
                  <tr>
                    <th className="p-2 border-r border-amber-200 bg-amber-200/80 sticky left-0 z-10 text-left">
                      CLR \ Fat
                    </th>
                    {cowFats.map(f => (
                      <th key={f} className="p-2 min-w-[58px] border-r border-amber-200 font-extrabold text-[11px]">
                        {f}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-200 font-mono text-[11px]">
                  {clrRows.map(clr => (
                    <tr key={clr} className="hover:bg-amber-50/50">
                      <td className="p-2 font-bold bg-ink-100 border-r border-ink-300 sticky left-0 z-10 text-left text-ink-800">
                        CLR {clr}
                      </td>
                      {cowFats.map(fat => {
                        const val = cowChart[clr]?.[fat] ?? 0;
                        return (
                          <td key={fat} className="p-1 border-r border-ink-200">
                            <input
                              type="number"
                              step="0.01"
                              value={val}
                              onChange={(e) => handleCellChange('cow', clr, fat, e.target.value)}
                              className="w-full text-center bg-transparent py-1 px-0.5 font-semibold text-ink-900 rounded hover:bg-sky-50 focus:bg-sky-100 focus:outline-none focus:ring-1 focus:ring-sky-500"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-center border-collapse">
                <thead className="bg-blue-100/70 text-blue-950 font-bold sticky top-0 border-b border-blue-300">
                  <tr>
                    <th className="p-2 border-r border-blue-200 bg-blue-200/80 sticky left-0 z-10 text-left">
                      CLR \ Fat
                    </th>
                    {buffaloFats.map(f => (
                      <th key={f} className="p-2 min-w-[62px] border-r border-blue-200 font-extrabold text-[11px]">
                        {f}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-200 font-mono text-[11px]">
                  {clrRows.map(clr => (
                    <tr key={clr} className="hover:bg-blue-50/50">
                      <td className="p-2 font-bold bg-ink-100 border-r border-ink-300 sticky left-0 z-10 text-left text-ink-800">
                        CLR {clr}
                      </td>
                      {buffaloFats.map(fat => {
                        const val = buffaloChart[clr]?.[fat] ?? 0;
                        return (
                          <td key={fat} className="p-1 border-r border-ink-200">
                            <input
                              type="number"
                              step="0.01"
                              value={val}
                              onChange={(e) => handleCellChange('buffalo', clr, fat, e.target.value)}
                              className="w-full text-center bg-transparent py-1 px-0.5 font-semibold text-ink-900 rounded hover:bg-sky-50 focus:bg-sky-100 focus:outline-none focus:ring-1 focus:ring-sky-500"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Modal Footer Note */}
        <div className="px-6 py-3 bg-white border-t border-ink-200 flex flex-col sm:flex-row items-center justify-between text-xs text-ink-600 shrink-0">
          <p>
            • Chart changes automatically apply to all real-time rate calculations across the dashboard.
          </p>
          <button
            onClick={onClose}
            className="mt-2 sm:mt-0 px-4 py-1.5 rounded-xl border border-ink-200 hover:bg-ink-100 font-semibold text-ink-700 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
