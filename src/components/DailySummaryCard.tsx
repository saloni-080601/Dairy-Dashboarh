import React from 'react';
import { format, parseISO, addDays } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useDairy } from '../context/DairyContext';
import { useLanguage } from '../context/LanguageContext';
import type { ChartMetric } from './MetricChartSheet';

const formatRupees = (amount: number) =>
  `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const DailySummaryCard: React.FC<{ onOpenChart?: (metric: ChartMetric) => void }> = ({ onOpenChart }) => {
  const { selectedDate, setSelectedDate, selectedDayRecord } = useDairy();
  const { language, t } = useLanguage();

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${date}T00:00:00`));

  const shiftDay = (days: number) => {
    try {
      setSelectedDate(format(addDays(parseISO(selectedDate), days), 'yyyy-MM-dd'));
    } catch {
      // ignore invalid date
    }
  };

  const morningEntries = selectedDayRecord?.morningEntries || [];
  const eveningEntries = selectedDayRecord?.eveningEntries || [];
  const allEntries = selectedDayRecord?.entries || [];

  const morning = {
    qty: selectedDayRecord?.morningQuantity || 0,
    amount: selectedDayRecord?.morningAmount || 0,
    rate: selectedDayRecord?.morningAvgRate || 0,
    fat: selectedDayRecord?.morningAvgFat || 0,
    clr: selectedDayRecord?.morningAvgClr || 0,
    entries: morningEntries.length,
  };
  const evening = {
    qty: selectedDayRecord?.eveningQuantity || 0,
    amount: selectedDayRecord?.eveningAmount || 0,
    rate: selectedDayRecord?.eveningAvgRate || 0,
    fat: selectedDayRecord?.eveningAvgFat || 0,
    clr: selectedDayRecord?.eveningAvgClr || 0,
    entries: eveningEntries.length,
  };
  const day = {
    qty: selectedDayRecord?.totalQuantity || 0,
    amount: selectedDayRecord?.totalAmount || 0,
    rate: selectedDayRecord?.avgRate || 0,
    fat: selectedDayRecord?.avgFat || 0,
    clr: selectedDayRecord?.avgClr || 0,
    snf: selectedDayRecord?.avgSnf || 0,
    entries: allEntries.length,
  };

  const morningPercent = day.qty > 0 ? Math.round((morning.qty / day.qty) * 100) : 0;
  const eveningPercent = day.qty > 0 ? 100 - morningPercent : 0;

  const rows = [
    { label: t('milkLabel'), morning: `${morning.qty} ${t('litres')}`, evening: `${evening.qty} ${t('litres')}`, day: `${day.qty} ${t('litres')}` },
    { label: t('moneyLabel'), morning: formatRupees(morning.amount), evening: formatRupees(evening.amount), day: formatRupees(day.amount) },
    {
      label: t('pricePerLitre'),
      morning: morning.rate > 0 ? `₹${morning.rate.toFixed(2)}` : '—',
      evening: evening.rate > 0 ? `₹${evening.rate.toFixed(2)}` : '—',
      day: day.rate > 0 ? `₹${day.rate.toFixed(2)}` : '—',
    },
    { label: t('fatLabel'), morning: `${morning.fat || 0}%`, evening: `${evening.fat || 0}%`, day: `${day.fat}%` },
    { label: t('clrLabel'), morning: String(morning.clr || 0), evening: String(evening.clr || 0), day: String(day.clr) },
    { label: t('entriesLabel'), morning: String(morning.entries), evening: String(evening.entries), day: String(day.entries) },
  ];

  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-pooja-600 to-[#c2410c] text-white shadow-panel">
        <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-4">
          <p className="text-sm font-semibold text-white/90">{t('todaysCollection')}</p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              aria-label="Previous day"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="h-9 rounded-full bg-white/15 px-2 text-xs font-semibold text-white [color-scheme:dark] focus:outline-none"
              aria-label="Select day"
            />
            <button
              type="button"
              onClick={() => shiftDay(1)}
              aria-label="Next day"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <p className="px-4 text-xs text-white/75">{formatDate(selectedDate)}</p>

        <button
          type="button"
          onClick={() => onOpenChart?.('money')}
          className="mt-3 w-full px-4 text-left active:bg-white/10"
        >
          <p className="font-mono text-[34px] font-semibold leading-none tracking-tight">{formatRupees(day.amount)}</p>
          <p className="mt-1 text-xs font-medium text-white/80">{t('tapMoneyForGraph')}</p>
        </button>

        <div className="mt-4 grid grid-cols-2 gap-2 px-3 pb-3">
          <button
            type="button"
            onClick={() => onOpenChart?.('milk')}
            className="rounded-2xl bg-white/15 px-3 py-3 text-left active:bg-white/25"
          >
            <p className="text-xs font-medium text-white/75">{t('milkLabel')}</p>
            <p className="mt-1 font-mono text-xl font-semibold">{day.qty} {t('litres')}</p>
          </button>
          <button
            type="button"
            onClick={() => onOpenChart?.('rate')}
            className="rounded-2xl bg-white/15 px-3 py-3 text-left active:bg-white/25"
          >
            <p className="text-xs font-medium text-white/75">{t('pricePerLitre')}</p>
            <p className="mt-1 font-mono text-xl font-semibold">{day.rate > 0 ? `₹${day.rate.toFixed(2)}` : '—'}</p>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        {[
          { key: 'morning', name: t('morning'), tone: 'bg-morning-light', stats: morning, share: morningPercent },
          { key: 'evening', name: t('evening'), tone: 'bg-evening-light', stats: evening, share: eveningPercent },
        ].map((session) => (
          <button
            key={session.key}
            type="button"
            onClick={() => onOpenChart?.('milk')}
            className={`rounded-2xl p-3.5 text-left shadow-panel ${session.tone}`}
          >
            <p className="text-xs font-semibold text-ink-600">{session.name}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-ink-900">{session.stats.qty} {t('litres')}</p>
            <p className="text-sm font-medium text-ink-700">{formatRupees(session.stats.amount)}</p>
            <p className="mt-2 text-xs text-ink-500">{t('fatLabel')} {session.stats.fat || 0}% · {t('clrLabel')} {session.stats.clr || 0}</p>
            {day.qty > 0 && <p className="mt-1 text-[11px] font-semibold text-ink-400">{t('ofTheDay', { pct: session.share })}</p>}
          </button>
        ))}
      </div>

      <div className="panel hidden sm:block">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[520px]">
            <thead>
              <tr>
                <th> </th>
                <th className="text-right">{t('morning')}</th>
                <th className="text-right">{t('evening')}</th>
                <th className="text-right">{t('dayTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="font-semibold text-ink-700">{row.label}</td>
                  <td className="text-right font-mono text-ink-800">{row.morning}</td>
                  <td className="text-right font-mono text-ink-800">{row.evening}</td>
                  <td className="text-right font-mono font-semibold text-ink-900">{row.day}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {day.qty > 0 && (
          <div className="border-t border-ink-100 px-5 py-4">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-500">
              <span>{t('morning')} {morning.qty} {t('litres')} ({morningPercent}%)</span>
              <span>{t('evening')} {evening.qty} {t('litres')} ({eveningPercent}%)</span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-ink-100">
              <div style={{ width: `${morningPercent}%` }} className="bg-ink-400" />
              <div style={{ width: `${eveningPercent}%` }} className="bg-pooja-700" />
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-ink-900">{t('entriesForDay')}</h3>
          <span className="text-xs text-ink-400">{allEntries.length}</span>
        </div>
        {allEntries.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-400">{t('noMilkRecordedDay')}</p>
        ) : (
          <>
          <ul className="divide-y divide-ink-100 sm:hidden">
            {allEntries.map((entry, index) => (
              <li key={entry.id || index} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink-900">
                    {entry.session === 'morning' ? t('morning') : t('evening')}
                    {entry.batch_label ? ` · ${entry.batch_label}` : ''}
                  </p>
                  <p className="text-xs text-ink-500">
                    {entry.milk_type === 'buffalo' ? t('buffalo') : t('cow')} · {t('fatLabel')} {entry.fat}% · {t('clrLabel')} {entry.clr}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-semibold text-ink-900">{entry.quantity} {t('litres')}</p>
                  <p className="font-mono text-xs text-ink-500">{formatRupees(entry.amount)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>{t('sessionLabel')}</th>
                  <th>{t('animalLabel')}</th>
                  <th className="text-right">{t('milkLabel')}</th>
                  <th className="text-right">{t('fatLabel')}</th>
                  <th className="text-right">{t('clrLabel')}</th>
                  <th className="text-right">{t('snfLabel')}</th>
                  <th className="text-right">{t('rateLabel')}</th>
                  <th className="text-right">{t('amountLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {allEntries.map((entry, index) => (
                  <tr key={entry.id || index}>
                    <td className="font-semibold text-ink-900">
                      {entry.session === 'morning' ? t('morning') : t('evening')}
                      {entry.batch_label ? ` · ${entry.batch_label}` : ''}
                    </td>
                    <td className="text-ink-500">{entry.milk_type === 'buffalo' ? t('buffalo') : t('cow')}</td>
                    <td className="text-right font-mono">{entry.quantity} {t('litres')}</td>
                    <td className="text-right font-mono">{entry.fat}%</td>
                    <td className="text-right font-mono">{entry.clr}</td>
                    <td className="text-right font-mono text-ink-500">{entry.snf}%</td>
                    <td className="text-right font-mono">₹{Number(entry.rate_per_liter).toFixed(2)}</td>
                    <td className="text-right font-mono font-semibold">{formatRupees(entry.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-ink-200 bg-ink-50 font-semibold text-ink-900">
                <tr>
                  <td colSpan={2}>{t('dayTotal')}</td>
                  <td className="text-right font-mono">{day.qty} {t('litres')}</td>
                  <td className="text-right font-mono">{day.fat}%</td>
                  <td className="text-right font-mono">{day.clr}</td>
                  <td className="text-right font-mono">{day.snf}%</td>
                  <td className="text-right font-mono">₹{day.rate.toFixed(2)}</td>
                  <td className="text-right font-mono">{formatRupees(day.amount)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          </>
        )}
      </div>
    </div>
  );
};
