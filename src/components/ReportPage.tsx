import React, { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Download, FileBarChart2, IndianRupee, Milk, PawPrint } from 'lucide-react';
import { useDairy } from '../context/DairyContext';
import { useLanguage } from '../context/LanguageContext';
import { fetchCalves, fetchCowCollection, fetchExpenses } from '../lib/supabase';
import type { CalfRecord, DairyExpense } from '../types/dairy';

type CowSummary = { cows: number; records: Awaited<ReturnType<typeof fetchCowCollection>>['records'] };

const money = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;

export const ReportPage: React.FC = () => {
  const { entries } = useDairy();
  const { t } = useLanguage();
  const litres = (value: number) => `${value.toLocaleString('en-IN', { maximumFractionDigits: 1 })} ${t('litres')}`;
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [expenses, setExpenses] = useState<DairyExpense[]>([]);
  const [calves, setCalves] = useState<CalfRecord[]>([]);
  const [cowSummary, setCowSummary] = useState<CowSummary>({ cows: 0, records: [] });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let current = true;
    Promise.all([fetchExpenses(), fetchCalves(), fetchCowCollection()]).then(([expenseResult, calfResult, cowResult]) => {
      if (!current) return;
      setExpenses(expenseResult.data);
      setCalves(calfResult.data);
      setCowSummary({ cows: cowResult.cows.length, records: cowResult.records });
      setIsLoading(false);
    }).catch(() => {
      if (current) setIsLoading(false);
    });
    return () => { current = false; };
  }, []);

  const report = useMemo(() => {
    const monthEntries = entries.filter(entry => entry.entry_date.startsWith(selectedMonth));
    const monthExpenses = expenses.filter(expense => expense.date.startsWith(selectedMonth));
    const byDate = new Map<string, { morning: number; evening: number; total: number; amount: number }>();
    for (const entry of monthEntries) {
      const row = byDate.get(entry.entry_date) ?? { morning: 0, evening: 0, total: 0, amount: 0 };
      if (entry.session === 'morning') row.morning += Number(entry.quantity || 0);
      else row.evening += Number(entry.quantity || 0);
      row.total += Number(entry.quantity || 0);
      row.amount += Number(entry.amount || 0);
      byDate.set(entry.entry_date, row);
    }
    const dailyRows = [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, values]) => ({ date, ...values }));
    const milkQuantity = monthEntries.reduce((total, entry) => total + Number(entry.quantity || 0), 0);
    const milkValue = monthEntries.reduce((total, entry) => total + Number(entry.amount || 0), 0);
    const expenseTotal = monthExpenses.reduce((total, expense) => total + Number(expense.amount || 0), 0);
    const cowMilk = cowSummary.records.filter(record => record.date.startsWith(selectedMonth)).reduce((total, record) => total + Number(record.quantity || 0), 0);
    return { dailyRows, milkQuantity, milkValue, expenseTotal, net: milkValue - expenseTotal, cowMilk, expenseCount: monthExpenses.length };
  }, [entries, expenses, selectedMonth, cowSummary.records]);

  const downloadCsv = () => {
    const rows = [
      ['Date', 'Morning (L)', 'Evening (L)', 'Total (L)', 'Milk value (INR)'],
      ...report.dailyRows.map(row => [row.date, row.morning.toFixed(1), row.evening.toFixed(1), row.total.toFixed(1), row.amount.toFixed(2)]),
      ['TOTAL', '', '', report.milkQuantity.toFixed(1), report.milkValue.toFixed(2)],
    ];
    const csv = rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `dairy-report-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-ink-200 bg-white p-4 shadow-panel sm:p-5">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900"><FileBarChart2 className="h-4 w-4 text-pooja-700" />{t('farmReports')}</h3>
          <p className="mt-1 text-sm text-ink-500">{t('farmReportsSub')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-ink-500">{t('reportMonth')}
            <input type="month" value={selectedMonth} onChange={event => setSelectedMonth(event.target.value)} className="ml-2 rounded-lg border border-ink-200 px-2.5 py-2 text-sm font-medium text-ink-800" />
          </label>
          <button type="button" onClick={downloadCsv} disabled={!report.dailyRows.length} className="inline-flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"><Download className="h-4 w-4" />{t('exportCsv')}</button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={t('farmReports')}>
        <SummaryCard icon={Milk} title={t('milkCollected')} value={litres(report.milkQuantity)} detail={t('daysRecorded', { count: report.dailyRows.length })} />
        <SummaryCard icon={IndianRupee} title={t('milkValue')} value={money(report.milkValue)} detail={t('allRecords')} />
        <SummaryCard icon={IndianRupee} title={t('recordedExpenses')} value={money(report.expenseTotal)} detail={`${report.expenseCount} ${t('records')}`} />
        <SummaryCard icon={FileBarChart2} title={t('netMilkValue')} value={money(report.net)} detail={`${t('milkValue')} − ${t('recordedExpenses')}`} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-panel">
        <div className="border-b border-ink-100 px-4 py-4 sm:px-5">
          <h3 className="text-sm font-semibold text-ink-900">{t('dailyMilkCollection')}</h3>
          <p className="mt-1 text-xs text-ink-500">{t('morningPlusEvening')}</p>
        </div>
        {report.dailyRows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-ink-50 text-xs uppercase tracking-wide text-ink-500"><tr><th className="px-4 py-3 font-semibold">{t('date')}</th><th className="px-4 py-3 font-semibold">{t('morning')}</th><th className="px-4 py-3 font-semibold">{t('evening')}</th><th className="px-4 py-3 font-semibold">{t('total')}</th><th className="px-4 py-3 text-right font-semibold">{t('milkValue')}</th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {report.dailyRows.map(row => <tr key={row.date} className="text-ink-700"><td className="px-4 py-3 font-medium">{format(parseISO(row.date), 'dd MMM yyyy')}</td><td className="px-4 py-3">{litres(row.morning)}</td><td className="px-4 py-3">{litres(row.evening)}</td><td className="px-4 py-3 font-semibold text-ink-900">{litres(row.total)}</td><td className="px-4 py-3 text-right">{money(row.amount)}</td></tr>)}
              </tbody>
              <tfoot className="border-t border-ink-200 bg-ink-50 font-semibold text-ink-900"><tr><td className="px-4 py-3">{t('monthTotal')}</td><td className="px-4 py-3">{litres(report.dailyRows.reduce((sum, row) => sum + row.morning, 0))}</td><td className="px-4 py-3">{litres(report.dailyRows.reduce((sum, row) => sum + row.evening, 0))}</td><td className="px-4 py-3">{litres(report.milkQuantity)}</td><td className="px-4 py-3 text-right">{money(report.milkValue)}</td></tr></tfoot>
            </table>
          </div>
        ) : <p className="px-5 py-8 text-center text-sm text-ink-500">{t('noMilkMonth')}</p>}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-panel sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900"><PawPrint className="h-4 w-4 text-pooja-700" />{t('cattleOverview')}</h3>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-ink-50 p-3"><p className="text-xl font-bold text-ink-900">{cowSummary.cows}</p><p className="mt-1 text-xs text-ink-500">{t('cowsLabel')}</p></div>
            <div className="rounded-xl bg-ink-50 p-3"><p className="text-xl font-bold text-ink-900">{calves.filter(calf => calf.stage !== 'sold' && calf.stage !== 'deceased').length}</p><p className="mt-1 text-xs text-ink-500">{t('activeCalves')}</p></div>
            <div className="rounded-xl bg-ink-50 p-3"><p className="text-xl font-bold text-ink-900">{litres(report.cowMilk)}</p><p className="mt-1 text-xs text-ink-500">{t('cowMilkThisMonth')}</p></div>
          </div>
        </div>
        <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-panel sm:p-5">
          <h3 className="text-sm font-semibold text-ink-900">{t('expenseSummary')}</h3>
          <p className="mt-1 text-xs text-ink-500">Expenses saved for {selectedMonth}.</p>
          <div className="mt-4 space-y-3">
            <ExpenseLine label="Cattle expenses" amount={expenses.filter(expense => expense.date.startsWith(selectedMonth) && expense.category_type === 'cow').reduce((sum, expense) => sum + expense.amount, 0)} />
            <ExpenseLine label="Dairy expenses" amount={expenses.filter(expense => expense.date.startsWith(selectedMonth) && expense.category_type === 'dairy').reduce((sum, expense) => sum + expense.amount, 0)} />
            {isLoading && <p className="text-xs text-ink-400">Loading expense and cattle details…</p>}
          </div>
        </div>
      </section>
    </div>
  );
};

const SummaryCard: React.FC<{ icon: React.ElementType; title: string; value: string; detail: string }> = ({ icon: Icon, title, value, detail }) => (
  <article className="rounded-2xl border border-ink-200 bg-white p-4 shadow-panel">
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-500"><Icon className="h-4 w-4 text-pooja-700" />{title}</div>
    <p className="mt-3 text-2xl font-bold tracking-tight text-ink-900">{value}</p>
    <p className="mt-1 text-xs text-ink-500">{detail}</p>
  </article>
);

const ExpenseLine: React.FC<{ label: string; amount: number }> = ({ label, amount }) => (
  <div className="flex items-center justify-between border-b border-ink-100 pb-2 text-sm last:border-0 last:pb-0"><span className="text-ink-600">{label}</span><strong className="text-ink-900">{money(amount)}</strong></div>
);
