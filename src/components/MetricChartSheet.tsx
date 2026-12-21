import React, { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { useDairy } from '../context/DairyContext';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { X } from 'lucide-react';

export type ChartMetric = 'milk' | 'money' | 'rate';

const TITLES: Record<ChartMetric, { title: string; hint: string }> = {
  milk: { title: 'Milk', hint: 'Morning and evening litres' },
  money: { title: 'Money', hint: 'Amount earned each day' },
  rate: { title: 'Price', hint: 'Average rupees per litre' },
};

interface MetricChartSheetProps {
  metric: ChartMetric;
  onClose: () => void;
}

export const MetricChartSheet: React.FC<MetricChartSheetProps> = ({ metric, onClose }) => {
  const { dailyRecords } = useDairy();

  const chartData = useMemo(() => {
    return [...dailyRecords]
      .slice(0, 30)
      .reverse()
      .map((record) => ({
        date: record.date.slice(5),
        label: format(parseISO(record.date), 'd MMM'),
        morning: record.morning?.quantity || record.morningQuantity || 0,
        evening: record.evening?.quantity || record.eveningQuantity || 0,
        litres: record.totalQuantity || 0,
        amount: record.totalAmount || 0,
        rate: record.avgRate || 0,
      }));
  }, [dailyRecords]);

  const total = chartData.reduce(
    (sum, row) => ({
      litres: sum.litres + row.litres,
      amount: sum.amount + row.amount,
    }),
    { litres: 0, amount: 0 }
  );
  const avgRate = total.litres ? total.amount / total.litres : 0;
  const headline =
    metric === 'milk'
      ? `${total.litres.toLocaleString('en-IN', { maximumFractionDigits: 1 })} L`
      : metric === 'money'
        ? `₹${total.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
        : avgRate
          ? `₹${avgRate.toFixed(2)}`
          : '₹0.00';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={TITLES[metric].title}>
      <button type="button" className="absolute inset-0 bg-ink-900/45" aria-label="Close graph" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-panel sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pooja-600">Last {chartData.length || 0} days</p>
            <h3 className="text-lg font-semibold text-ink-900">{TITLES[metric].title}</h3>
            <p className="text-xs text-ink-500">{TITLES[metric].hint}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full bg-ink-50 p-2 text-ink-700" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <p className="font-mono text-3xl font-semibold tracking-tight text-ink-900">{headline}</p>
          <p className="mb-3 text-xs text-ink-500">Total of the days in this graph</p>

          {chartData.length === 0 ? (
            <p className="rounded-2xl bg-ink-50 px-4 py-10 text-center text-sm text-ink-500">
              Graph will show after the first milk entry is saved.
            </p>
          ) : (
            <div className="h-64 w-full rounded-2xl bg-ink-50/70 p-2">
              <ResponsiveContainer width="100%" height="100%">
                {metric === 'money' ? (
                  <BarChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece9e2" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b6459' }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10, fill: '#6b6459' }} />
                    <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Money']} />
                    <Bar dataKey="amount" fill="#f15a22" radius={[6, 6, 0, 0]} />
                  </BarChart>
                ) : metric === 'rate' ? (
                  <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece9e2" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b6459' }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10, fill: '#6b6459' }} />
                    <Tooltip formatter={(value) => [`₹${Number(value).toFixed(2)}`, 'Per litre']} />
                    <Line type="monotone" dataKey="rate" stroke="#133a26" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                ) : (
                  <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece9e2" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b6459' }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10, fill: '#6b6459' }} />
                    <Tooltip formatter={(value, name) => [`${value} L`, name === 'morning' ? 'Morning' : 'Evening']} />
                    <Area type="monotone" dataKey="morning" stackId="milk" stroke="#d97706" fill="#fde68a" />
                    <Area type="monotone" dataKey="evening" stackId="milk" stroke="#133a26" fill="#add4b8" />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          )}

          <ul className="mt-4 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100">
            {[...chartData].reverse().map((row) => (
              <li key={row.label + row.date} className="flex items-center justify-between gap-3 px-3 py-3">
                <span className="text-sm font-semibold text-ink-800">{row.label}</span>
                <span className="font-mono text-sm text-ink-900">
                  {metric === 'milk' && `${row.litres} L`}
                  {metric === 'money' && `₹${row.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
                  {metric === 'rate' && (row.rate ? `₹${row.rate.toFixed(2)}` : '—')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
