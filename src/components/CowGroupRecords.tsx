import React, { useEffect, useMemo, useState } from 'react';
import { format, parseISO, addDays, subDays } from 'date-fns';
import {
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
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Droplets,
  Milk,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useDairy, CowMilkRecord, CowProfile } from '../context/DairyContext';
import { useLanguage } from '../context/LanguageContext';
import { StatCard } from './StatCard';
import {
  saveCowMilkRecord as saveCowMilkRecordApi,
  getSupabaseClient,
} from '../lib/supabase';

function localDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

const STORAGE_KEY_COWS = 'dairy_cows_list';
const STORAGE_KEY_COW_RECORDS = 'dairy_cow_records';

function removeSeededCowSheetData() {
  try {
    const storedRecords = localStorage.getItem(STORAGE_KEY_COW_RECORDS);
    const records = storedRecords ? (JSON.parse(storedRecords) as CowMilkRecord[]) : [];
    const userRecords = Array.isArray(records)
      ? records.filter((record) => !record.id.startsWith('seed-'))
      : [];
    localStorage.setItem(STORAGE_KEY_COW_RECORDS, JSON.stringify(userRecords));

    const storedCows = localStorage.getItem(STORAGE_KEY_COWS);
    const cows = storedCows ? (JSON.parse(storedCows) as CowProfile[]) : [];
    if (Array.isArray(cows)) {
      const userCowIds = new Set(userRecords.map((record) => record.cowId));
      const remainingCows = cows.filter(
        (cow) => !/^sheet-G(?:1|2|3|4|6|7|8)$/.test(cow.id) || userCowIds.has(cow.id)
      );
      localStorage.setItem(STORAGE_KEY_COWS, JSON.stringify(remainingCows));
    }
  } catch {
    // ignore malformed legacy browser storage
  }
}

export const CowGroupRecords: React.FC<{ isAdmin?: boolean }> = ({ isAdmin = false }) => {
  const {
    dailyRecords,
    rateSettings,
    cows,
    cowMilkRecords: cowRecords,
    setCowMilkRecords: setCowRecords,
    isCowsLoading: isLoading,
    cowsError: loadError,
    refreshCows,
    addCow,
    deleteCow,
  } = useDairy();
  const { t } = useLanguage();

  const unitL = t('litres');
  const litres = (value: number | null | undefined) =>
    value == null ? '—' : `${value.toFixed(1)} ${unitL}`;

  const [activeTab, setActiveTab] = useState<'daily' | 'history'>('daily');
  const [showAddCowForm, setShowAddCowForm] = useState(false);

  // Clean up legacy demo data once on mount
  useEffect(() => {
    removeSeededCowSheetData();
  }, []);

  // All-months total average rate per litre calculated from milk records
  const overallAvgRate = useMemo(() => {
    let totalLitres = 0;
    let totalAmount = 0;
    for (const r of dailyRecords) {
      totalLitres += r.totalQuantity || 0;
      totalAmount += r.totalAmount || 0;
    }
    if (totalLitres > 0) return Number((totalAmount / totalLitres).toFixed(2));
    return rateSettings.standard_rate || 40.0;
  }, [dailyRecords, rateSettings]);

  // Month filter for History Tab
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  const [chartMonth, setChartMonth] = useState('all');
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');

  // Selected date for Daily Collection & Entry Tab
  const [selectedDayDate, setSelectedDayDate] = useState<string>(localDate);

  // Selected cow & Add Cow form state
  const [selectedCow, setSelectedCow] = useState<string>('');
  const [cowName, setCowName] = useState('');
  const [addCowError, setAddCowError] = useState('');
  const [showInlineAddCow, setShowInlineAddCow] = useState(false);

  // Delete cow confirmation state
  const [cowToDelete, setCowToDelete] = useState<CowProfile | null>(null);
  const [isDeletingCow, setIsDeletingCow] = useState(false);

  // Milk entry form states
  const [entryCowId, setEntryCowId] = useState('');
  const [entrySession, setEntrySession] = useState<'morning' | 'evening'>('morning');
  const [sessionPickerOpen, setSessionPickerOpen] = useState(true);
  const [editingRecordKey, setEditingRecordKey] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [bulkQuantities, setBulkQuantities] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState('');
  const [formIsError, setFormIsError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Keep selectedCow / entryCowId aligned with actual registered cows
  useEffect(() => {
    if (cows.length === 0) {
      setSelectedCow('');
      setEntryCowId('');
      setEditingRecordKey(null);
      setActiveTab('daily');
      return;
    }
    setSelectedCow((current) => (cows.some((c) => c.name === current) ? current : cows[0].name));
    setEntryCowId((current) => (cows.some((c) => c.id === current) ? current : cows[0].id));
  }, [cows]);

  const availableCows = useMemo(
    () =>
      cows.filter((cow) => {
        const record = cowRecords.find(
          (item) =>
            item.cowId === cow.id &&
            item.date === selectedDayDate &&
            item.session === entrySession
        );
        return !record || record.id === editingRecordKey;
      }),
    [cows, cowRecords, selectedDayDate, entrySession, editingRecordKey]
  );

  const savedForSelectedSession = useMemo(
    () =>
      cowRecords.filter(
        (record) => record.date === selectedDayDate && record.session === entrySession
      ),
    [cowRecords, selectedDayDate, entrySession]
  );

  useEffect(() => {
    if (!availableCows.some((cow) => cow.id === entryCowId)) {
      setEntryCowId(availableCows[0]?.id ?? '');
    }
  }, [availableCows, entryCowId]);

  useEffect(() => {
    setBulkQuantities({});
  }, [selectedDayDate, entrySession]);

  // Tab 1: Daily Collection Calculations (only registered cows!)
  const registeredCowIds = useMemo(() => new Set(cows.map((c) => c.id)), [cows]);
  const validCowRecords = useMemo(
    () => cowRecords.filter((record) => registeredCowIds.has(record.cowId)),
    [cowRecords, registeredCowIds]
  );

  const dailyCowCollection = useMemo(() => {
    return cows.map((cow) => {
      const morningRec = validCowRecords.find(
        (r) => r.cowId === cow.id && r.date === selectedDayDate && r.session === 'morning'
      );
      const eveningRec = validCowRecords.find(
        (r) => r.cowId === cow.id && r.date === selectedDayDate && r.session === 'evening'
      );
      const morningQty = morningRec ? morningRec.quantity : null;
      const eveningQty = eveningRec ? eveningRec.quantity : null;
      const totalQty = (morningQty ?? 0) + (eveningQty ?? 0);
      const hasMorning = morningQty !== null;
      const hasEvening = eveningQty !== null;

      let status: 'full' | 'morning_only' | 'evening_only' | 'pending' = 'pending';
      if (hasMorning && hasEvening) status = 'full';
      else if (hasMorning) status = 'morning_only';
      else if (hasEvening) status = 'evening_only';

      return { cow, morningQty, eveningQty, totalQty, hasMorning, hasEvening, status };
    });
  }, [cows, validCowRecords, selectedDayDate]);

  const dailyTotals = useMemo(() => {
    let morningTotal = 0;
    let eveningTotal = 0;
    let milkedCowsCount = 0;
    for (const item of dailyCowCollection) {
      if (item.morningQty !== null) morningTotal += item.morningQty;
      if (item.eveningQty !== null) eveningTotal += item.eveningQty;
      if (item.hasMorning || item.hasEvening) milkedCowsCount++;
    }
    return {
      morningTotal: Number(morningTotal.toFixed(1)),
      eveningTotal: Number(eveningTotal.toFixed(1)),
      dayTotal: Number((morningTotal + eveningTotal).toFixed(1)),
      averagePerCow:
        milkedCowsCount > 0
          ? Number(((morningTotal + eveningTotal) / milkedCowsCount).toFixed(1))
          : 0,
      milkedCowsCount,
      totalCowsCount: cows.length,
    };
  }, [dailyCowCollection, cows.length]);

  // Tab 2: History & Month Calculations (only registered cows!)
  const historyRows = useMemo(() => {
    const cowNameById = new Map(cows.map((cow) => [cow.id, cow.name]));
    const totalsByDate = new Map<string, Map<string, number>>();

    validCowRecords
      .filter((record) => record.date.startsWith(month))
      .forEach((record) => {
        const cName = cowNameById.get(record.cowId);
        if (!cName) return;
        if (!totalsByDate.has(record.date)) totalsByDate.set(record.date, new Map());
        const totalsForDate = totalsByDate.get(record.date)!;
        totalsForDate.set(cName, (totalsForDate.get(cName) ?? 0) + record.quantity);
      });

    return [...totalsByDate.keys()]
      .sort((a, b) => b.localeCompare(a))
      .map((date) => {
        const totalsForDate = totalsByDate.get(date)!;
        const groupTotals: Record<string, number | null> = {};
        for (const cow of cows) {
          groupTotals[cow.name] = totalsForDate.get(cow.name) ?? null;
        }
        let dayTotal = 0;
        totalsForDate.forEach((value) => {
          dayTotal += value;
        });
        return { date, groupTotals, dayTotal: Number(dayTotal.toFixed(1)) };
      });
  }, [month, validCowRecords, cows]);

  const monthTotals = useMemo(() => {
    const groupTotals: Record<string, number> = {};
    for (const cow of cows) {
      const sum = historyRows.reduce(
        (total, row) => total + (row.groupTotals[cow.name] ?? 0),
        0
      );
      groupTotals[cow.name] = Number(sum.toFixed(1));
    }
    const dayTotal = Number(
      historyRows.reduce((total, row) => total + row.dayTotal, 0).toFixed(1)
    );
    return { groupTotals, dayTotal };
  }, [historyRows, cows]);

  const cowLifetimeStats = useMemo(() => {
    const targetCow = cows.find((c) => c.name === selectedCow);
    if (!targetCow) {
      return {
        morningTotal: 0,
        eveningTotal: 0,
        grandTotal: 0,
        milkingDaysCount: 0,
        avgDaily: 0,
        firstMilkingDate: null as string | null,
      };
    }
    const recordsForCow = validCowRecords.filter((r) => r.cowId === targetCow.id);
    let mSum = 0;
    let eSum = 0;
    const daysSet = new Set<string>();
    for (const r of recordsForCow) {
      if (r.session === 'morning') mSum += r.quantity;
      if (r.session === 'evening') eSum += r.quantity;
      daysSet.add(r.date);
    }
    const grandTotal = mSum + eSum;
    const milkingDaysCount = daysSet.size;
    const avgDaily =
      milkingDaysCount > 0 ? Number((grandTotal / milkingDaysCount).toFixed(1)) : 0;
    const sortedDates = [...daysSet].sort();
    return {
      morningTotal: Number(mSum.toFixed(1)),
      eveningTotal: Number(eSum.toFixed(1)),
      grandTotal: Number(grandTotal.toFixed(1)),
      milkingDaysCount,
      avgDaily,
      firstMilkingDate: sortedDates[0] ?? null,
    };
  }, [cows, validCowRecords, selectedCow]);

  const cowRevenue = useMemo(
    () => Number((cowLifetimeStats.grandTotal * overallAvgRate).toFixed(2)),
    [cowLifetimeStats.grandTotal, overallAvgRate]
  );

  const cowDailyRevenue = useMemo(
    () => Number((cowLifetimeStats.avgDaily * overallAvgRate).toFixed(2)),
    [cowLifetimeStats.avgDaily, overallAvgRate]
  );

  const allCowsLifetimeStats = useMemo(() => {
    const totalMilk = validCowRecords.reduce((total, record) => total + record.quantity, 0);
    const milkingDays = new Set(validCowRecords.map((record) => record.date)).size;
    const dailyAverage =
      milkingDays > 0 ? Number((totalMilk / milkingDays).toFixed(1)) : 0;
    return {
      totalMilk: Number(totalMilk.toFixed(1)),
      dailyAverage,
      revenue: Number((totalMilk * overallAvgRate).toFixed(2)),
    };
  }, [validCowRecords, overallAvgRate]);

  const chartCow = cows.find((cow) => cow.name === selectedCow);
  const chartMonths = useMemo(() => {
    return Array.from(
      new Set(
        validCowRecords
          .filter((record) => !chartCow || record.cowId === chartCow.id)
          .map((record) => record.date.slice(0, 7))
      )
    ).sort((a, b) => b.localeCompare(a));
  }, [chartCow, validCowRecords]);

  const cowMilkChart = useMemo(() => {
    if (!chartCow) return [];
    const relevantRecords = validCowRecords.filter(
      (record) =>
        record.cowId === chartCow.id &&
        (chartMonth === 'all' || record.date.startsWith(chartMonth))
    );
    const totalsByDate = new Map<string, number>();
    for (const record of relevantRecords) {
      totalsByDate.set(record.date, (totalsByDate.get(record.date) ?? 0) + record.quantity);
    }
    return [...totalsByDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, milk]) => ({ date, milk: Number(milk.toFixed(1)) }));
  }, [chartCow, chartMonth, validCowRecords]);

  const cowMilkExtremes = useMemo(() => {
    if (cowMilkChart.length === 0) return { highest: null, lowest: null, average: null };
    const average =
      cowMilkChart.reduce((total, entry) => total + entry.milk, 0) / cowMilkChart.length;
    return {
      highest: cowMilkChart.reduce((best, entry) => (entry.milk > best.milk ? entry : best)),
      lowest: cowMilkChart.reduce((best, entry) => (entry.milk < best.milk ? entry : best)),
      average: Number(average.toFixed(1)),
    };
  }, [cowMilkChart]);

  // Actions
  const handleSaveCow = async (event: React.FormEvent) => {
    event.preventDefault();
    setAddCowError('');
    const trimmed = cowName.trim();
    if (!trimmed) {
      setAddCowError(t('cowNameRequired'));
      return;
    }

    setIsSaving(true);
    const result = await addCow(trimmed);
    setIsSaving(false);

    if (result.error || !result.cow) {
      setAddCowError(
        result.error === 'DUPLICATE_COW'
          ? t('cowDuplicateError')
          : result.error || t('errorGeneric')
      );
      return;
    }

    setSelectedCow(result.cow.name);
    setEntryCowId(result.cow.id);
    setCowName('');
    setShowAddCowForm(false);
    setShowInlineAddCow(false);
    setFormIsError(false);
    setFormMessage(t('cowAddedSuccess', { name: result.cow.name }));
  };

  const handleConfirmDeleteCow = async () => {
    if (!cowToDelete) return;
    setIsDeletingCow(true);
    const res = await deleteCow(cowToDelete.id);
    setIsDeletingCow(false);
    if (!res.success) {
      setFormIsError(true);
      setFormMessage(res.error || t('errorGeneric'));
      setCowToDelete(null);
      return;
    }
    setFormIsError(false);
    setFormMessage(t('cowDeletedSuccess', { name: cowToDelete.name }));
    setCowToDelete(null);
  };

  const saveCowMilk = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormMessage('');
    setFormIsError(false);

    if (!editingRecordKey) {
      const entries = availableCows
        .map((cow) => ({ cow, quantity: Number(bulkQuantities[cow.id]) }))
        .filter(
          (item) =>
            bulkQuantities[item.cow.id]?.trim() &&
            Number.isFinite(item.quantity) &&
            item.quantity > 0
        );
      if (!entries.length) {
        setFormIsError(true);
        setFormMessage(t('entryFillRequired'));
        return;
      }

      setIsSaving(true);
      const savedRecords: CowMilkRecord[] = [];
      const saveErrors: string[] = [];
      for (const item of entries) {
        const result = await saveCowMilkRecordApi({
          cow_id: item.cow.id,
          date: selectedDayDate,
          session: entrySession,
          quantity: item.quantity,
        });
        if (result.record) {
          savedRecords.push({
            id: result.record.id,
            cowId: result.record.cow_id,
            date: result.record.date,
            session: result.record.session,
            quantity: result.record.quantity,
          });
        } else {
          saveErrors.push(`${item.cow.name}: ${result.error || t('errorGeneric')}`);
        }
      }
      setIsSaving(false);
      setCowRecords((current) => {
        const savedKeys = new Set(
          savedRecords.map((record) => `${record.cowId}:${record.date}:${record.session}`)
        );
        return [
          ...savedRecords,
          ...current.filter(
            (record) => !savedKeys.has(`${record.cowId}:${record.date}:${record.session}`)
          ),
        ];
      });
      setBulkQuantities({});
      setFormIsError(saveErrors.length > 0 && savedRecords.length === 0);
      setFormMessage(
        saveErrors.length
          ? `${savedRecords.length} ${t('saved')}; ${saveErrors.join(' ')}`
          : `${t('saved')} (${savedRecords.length})`
      );
      return;
    }

    const milkQuantity = Number(quantity);
    if (!Number.isFinite(milkQuantity) || milkQuantity <= 0) {
      setFormIsError(true);
      setFormMessage(t('entryFillRequired'));
      return;
    }

    const targetCow = cows.find((cow) => cow.id === entryCowId);
    if (!targetCow) return;

    setIsSaving(true);
    const result = await saveCowMilkRecordApi({
      cow_id: entryCowId,
      date: selectedDayDate,
      session: entrySession,
      quantity: milkQuantity,
    });
    setIsSaving(false);
    if (!result.record) {
      setFormIsError(true);
      setFormMessage(result.error || t('errorGeneric'));
      return;
    }

    const saved: CowMilkRecord = {
      id: result.record.id,
      cowId: result.record.cow_id,
      date: result.record.date,
      session: result.record.session,
      quantity: result.record.quantity,
    };

    setCowRecords((current) => {
      const filtered = current.filter(
        (record) =>
          !(
            record.cowId === saved.cowId &&
            record.date === saved.date &&
            record.session === saved.session
          )
      );
      return [saved, ...filtered];
    });

    setSelectedCow(targetCow.name);
    setQuantity('');
    setEditingRecordKey(null);
    setFormIsError(false);
    setFormMessage(
      `${t('saved')}: ${targetCow.name} · ${milkQuantity} ${unitL} (${t(entrySession)})`
    );
  };

  const handleQuickAddSession = (
    cow: CowProfile,
    session: 'morning' | 'evening',
    existingQty?: number | null
  ) => {
    const existing = validCowRecords.find(
      (record) =>
        record.cowId === cow.id && record.date === selectedDayDate && record.session === session
    );
    setEntryCowId(cow.id);
    setSelectedCow(cow.name);
    setEntrySession(session);
    setSessionPickerOpen(false);
    setQuantity(existingQty ? String(existingQty) : '');
    setEditingRecordKey(existing?.id ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRecord = async (
    cowId: string,
    date: string,
    session: 'morning' | 'evening'
  ) => {
    if (!window.confirm(t('deleteRecordConfirm', { session: t(session) }))) return;
    const client = getSupabaseClient();
    if (!client) {
      setFormIsError(true);
      setFormMessage(t('connectSupabaseFirst'));
      return;
    }
    const { error } = await client
      .from('cow_milk_records')
      .delete()
      .match({ cow_id: cowId, date, session });
    if (error) {
      setFormIsError(true);
      setFormMessage(error.message);
      return;
    }
    setCowRecords((current) =>
      current.filter(
        (r) => !(r.cowId === cowId && r.date === date && r.session === session)
      )
    );
    setFormIsError(false);
    setFormMessage(t('recordDeleted'));
  };

  const handlePrevDay = () => {
    try {
      setSelectedDayDate(format(subDays(parseISO(selectedDayDate), 1), 'yyyy-MM-dd'));
    } catch {
      // ignore
    }
  };

  const handleNextDay = () => {
    try {
      setSelectedDayDate(format(addDays(parseISO(selectedDayDate), 1), 'yyyy-MM-dd'));
    } catch {
      // ignore
    }
  };

  // =========================================================================
  // LOADING STATE
  // =========================================================================
  if (isLoading) {
    return (
      <div className="rounded-3xl border border-ink-200/80 bg-white p-10 text-center shadow-panel">
        <RefreshCw className="mx-auto h-7 w-7 animate-spin text-pooja-600" />
        <p className="mt-3 text-sm font-medium text-ink-500">{t('loading')}</p>
      </div>
    );
  }

  // =========================================================================
  // ERROR STATE (no dummy fallback!)
  // =========================================================================
  if (loadError) {
    return (
      <div
        role="alert"
        className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-panel"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-ink-900">
          {t('loadErrorPrefix')}
        </h3>
        <p className="mt-1 text-sm text-rose-700">{loadError}</p>
        <button
          type="button"
          onClick={() => void refreshCows()}
          className="btn-primary mt-5 px-5"
        >
          <RefreshCw className="h-4 w-4" />
          {t('retry')}
        </button>
      </div>
    );
  }

  // =========================================================================
  // EMPTY STATE: NO COWS ADDED YET (hide ALL production forms, tables, charts)
  // =========================================================================
  if (cows.length === 0) {
    if (showAddCowForm) {
      return (
        <div className="mx-auto max-w-xl">
          <div className="rounded-3xl border border-ink-200/80 bg-white p-6 shadow-panel sm:p-8">
            <button
              type="button"
              onClick={() => {
                setShowAddCowForm(false);
                setAddCowError('');
              }}
              className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 transition hover:text-ink-900"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('back')}
            </button>

            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pooja-500 to-pooja-700 text-white shadow-sm">
                <Plus className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-xl font-bold tracking-tight text-ink-900">
                  {t('addCowTitle')}
                </h3>
                <p className="mt-1 text-sm text-ink-500">{t('addCowSubtitle')}</p>
              </div>
            </div>

            <form onSubmit={handleSaveCow} className="mt-6 space-y-4">
              <label className="block">
                <span className="field-label">{t('cowNameInputLabel')}</span>
                <input
                  required
                  autoFocus
                  value={cowName}
                  onChange={(e) => setCowName(e.target.value)}
                  placeholder={t('cowNamePlaceholder')}
                  className="field-input font-sans text-base"
                />
              </label>

              {addCowError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  {addCowError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddCowForm(false);
                    setAddCowError('');
                  }}
                  className="btn-secondary min-h-11 px-5"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !cowName.trim()}
                  className="btn-primary min-h-11 px-6 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  {isSaving ? t('addingCow') : t('saveCowBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-2xl">
        <div className="overflow-hidden rounded-3xl border border-ink-200/80 bg-white shadow-panel">
          <div className="bg-gradient-to-br from-orange-50 via-white to-amber-50/70 px-6 py-12 text-center sm:px-10 sm:py-16">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-pooja-100 to-amber-100 text-pooja-700 shadow-sm ring-8 ring-pooja-50/70">
              <Milk className="h-10 w-10" strokeWidth={1.8} />
            </div>

            <h3 className="mt-7 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
              {t('prodEmptyTitle')}
            </h3>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-600 sm:text-base">
              {t('prodEmptySubtitle')}
            </p>

            <div className="mt-8">
              <button
                type="button"
                onClick={() => {
                  setAddCowError('');
                  setShowAddCowForm(true);
                }}
                className="btn-primary mx-auto min-h-12 rounded-2xl px-7 text-base font-semibold shadow-md transition hover:shadow-lg"
              >
                <Plus className="h-5 w-5" />
                {t('addYourFirstCow')}
              </button>
            </div>

            <div className="mx-auto mt-8 inline-flex items-center gap-2 rounded-full border border-ink-200/80 bg-white/80 px-4 py-2 text-xs text-ink-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{t('prodEmptyHint')}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FULL PRODUCTION DASHBOARD (1+ registered cows)
  // =========================================================================
  const sessionLabel = entrySession === 'morning' ? t('morning') : t('evening');

  return (
    <div className="space-y-5">
      {/* Tab Switcher */}
      <div className="flex gap-1 rounded-xl bg-ink-100 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
            activeTab === 'daily'
              ? 'bg-white text-ink-900 shadow-sm'
              : 'text-ink-500 hover:text-ink-800'
          }`}
        >
          <Calendar className="h-4 w-4 text-pooja-600" />
          <span>{t('tabDailyCollection')}</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'history'
                ? 'bg-white text-ink-900 shadow-sm'
                : 'text-ink-500 hover:text-ink-800'
            }`}
          >
            <CalendarRange className="h-4 w-4 text-dairy-600" />
            <span>{t('tabHistoryTotals')}</span>
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: DAILY COLLECTION & ENTRY                                   */}
      {/* ================================================================= */}
      {activeTab === 'daily' && (
        <div className="space-y-6">
          {/* Summary Metric Cards: Morning / Evening / Total / Avg / Cows Milked */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 shadow-panel">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-800">
                <Sun className="h-3.5 w-3.5" />
                {t('morningMilk')}
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-ink-900">
                {litres(dailyTotals.morningTotal)}
              </p>
            </div>

            <div className="rounded-2xl border border-dairy-200/80 bg-dairy-50/70 p-4 shadow-panel">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-dairy-700">
                <Moon className="h-3.5 w-3.5" />
                {t('eveningMilk')}
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-ink-900">
                {litres(dailyTotals.eveningTotal)}
              </p>
            </div>

            <div className="rounded-2xl border border-pooja-200 bg-pooja-50 p-4 shadow-panel">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-pooja-700">
                <Droplets className="h-3.5 w-3.5" />
                {t('dayGrandTotal')}
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-pooja-900">
                {litres(dailyTotals.dayTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-pooja-700">{t('morningPlusEvening')}</p>
            </div>

            <div className="rounded-2xl border border-ink-200/80 bg-white p-4 shadow-panel">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                <Users className="h-3.5 w-3.5" />
                {t('cowsMilked')}
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-ink-900">
                {dailyTotals.milkedCowsCount}{' '}
                <span className="text-sm font-normal text-ink-400">
                  / {dailyTotals.totalCowsCount}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-ink-500">
                {t('dailyAvgPerCow')}: {litres(dailyTotals.averagePerCow)}
              </p>
            </div>
          </div>

          {/* Entry Form Card */}
          <div className="panel overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-ink-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-pooja-100 text-pooja-700">
                  <Droplets className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                    {t('dailyLogging')}
                  </p>
                  <h3 className="mt-0.5 text-base font-semibold tracking-tight text-ink-900">
                    {t('cowMilkEntryForm')}
                  </h3>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-pooja-50 px-2.5 py-1 text-xs font-semibold text-pooja-700">
                  {t('cowsRegisteredCount', { count: cows.length })}
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddCowError('');
                      setShowInlineAddCow(!showInlineAddCow);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-pooja-200 bg-pooja-50 px-3 py-1.5 text-xs font-semibold text-pooja-700 transition hover:bg-pooja-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{showInlineAddCow ? t('close') : t('addCow')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Inline Quick Add Cow Drawer */}
            {isAdmin && showInlineAddCow && (
              <div className="border-b border-ink-200 bg-pooja-50/50 p-4">
                <div className="mx-auto max-w-xl space-y-2">
                  <span className="text-xs font-semibold text-pooja-900">
                    {t('addCowTitle')}
                  </span>
                  <form onSubmit={handleSaveCow} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      required
                      value={cowName}
                      onChange={(e) => setCowName(e.target.value)}
                      placeholder={t('cowNamePlaceholder')}
                      className="field-input flex-1 bg-white py-2 font-sans text-sm"
                    />
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="btn-primary shrink-0 py-2 text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      {isSaving ? t('addingCow') : t('saveCowBtn')}
                    </button>
                  </form>
                  {addCowError && (
                    <p className="text-xs font-medium text-rose-700" role="alert">
                      {addCowError}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="p-5">
              <form onSubmit={saveCowMilk} className="space-y-4">
                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
                  {/* Date */}
                  <div>
                    <label className="field-label flex items-center justify-between">
                      <span>{t('collectionDate')}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedDayDate(localDate())}
                        className="text-[10px] font-semibold text-pooja-700 hover:underline"
                      >
                        {t('today')}
                      </button>
                    </label>
                    <input
                      required
                      type="date"
                      value={selectedDayDate}
                      onChange={(e) => {
                        setSelectedDayDate(e.target.value);
                        setEditingRecordKey(null);
                      }}
                      className="field-input font-sans text-xs"
                    />
                  </div>

                  {/* Session */}
                  <div>
                    <label className="field-label">{t('sessionLabel')}</label>
                    {sessionPickerOpen ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEntrySession('morning');
                            setSessionPickerOpen(false);
                            setEditingRecordKey(null);
                            setQuantity('');
                            setBulkQuantities({});
                          }}
                          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition ${
                            entrySession === 'morning'
                              ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                              : 'border border-ink-200 bg-white text-ink-600 hover:bg-amber-50'
                          }`}
                        >
                          <Sun className="h-4 w-4 text-amber-600" /> {t('morning')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEntrySession('evening');
                            setSessionPickerOpen(false);
                            setEditingRecordKey(null);
                            setQuantity('');
                            setBulkQuantities({});
                          }}
                          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition ${
                            entrySession === 'evening'
                              ? 'bg-dairy-100 text-dairy-700 ring-1 ring-dairy-200'
                              : 'border border-ink-200 bg-white text-ink-600 hover:bg-dairy-50'
                          }`}
                        >
                          <Moon className="h-4 w-4 text-dairy-600" /> {t('evening')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSessionPickerOpen(true)}
                        className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition ${
                          entrySession === 'morning'
                            ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300 hover:bg-amber-200'
                            : 'bg-dairy-100 text-dairy-700 ring-1 ring-dairy-200 hover:bg-dairy-200'
                        }`}
                      >
                        {entrySession === 'morning' ? (
                          <Sun className="h-4 w-4 text-amber-600" />
                        ) : (
                          <Moon className="h-4 w-4 text-dairy-600" />
                        )}
                        <span>{sessionLabel}</span>
                        <span className="text-xs font-medium opacity-70">
                          · {t('tapToChange')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {savedForSelectedSession.length > 0 && !editingRecordKey && (
                  <div
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950"
                    role="status"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <p>
                      {t('alreadyEnteredBanner', {
                        session: sessionLabel,
                        count: savedForSelectedSession.length,
                      })}
                    </p>
                  </div>
                )}

                {/* Bulk / Single Entry Inputs */}
                <div className="rounded-xl border border-ink-100 bg-ink-50/60 p-4">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-800">
                      {editingRecordKey
                        ? t('editCowSessionEntry', { cow: selectedCow, session: sessionLabel })
                        : t('enterLitresForAllCows', { session: sessionLabel })}
                    </span>
                    <span className="text-[10px] text-ink-500">{t('fillRowsHint')}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {(editingRecordKey
                      ? cows.filter((cow) => cow.id === entryCowId)
                      : availableCows
                    ).map((cow) => {
                      const existing = validCowRecords.find(
                        (record) =>
                          record.cowId === cow.id &&
                          record.date === selectedDayDate &&
                          record.session === entrySession
                      );
                      const isEditingThis = existing?.id === editingRecordKey;
                      const isOpen = !existing || isEditingThis;
                      const lockedForEdit = Boolean(editingRecordKey && !isEditingThis);
                      return (
                        <label
                          key={cow.id}
                          className={`rounded-lg border p-2.5 ${
                            isOpen
                              ? 'border-ink-200 bg-white'
                              : 'border-pooja-100 bg-pooja-50/70'
                          }`}
                        >
                          <span className="mb-1.5 flex items-center justify-between text-xs font-bold text-ink-800">
                            <span className="truncate">{cow.name}</span>
                            {existing && !isEditingThis && (
                              <span className="text-[10px] font-semibold text-pooja-700">
                                {t('savedBadge')} · {existing.quantity} {unitL}
                              </span>
                            )}
                          </span>
                          <span className="relative block">
                            <input
                              type="number"
                              min="0.1"
                              step="0.1"
                              inputMode="decimal"
                              disabled={!isOpen || lockedForEdit || isSaving}
                              value={
                                isEditingThis ? quantity : (bulkQuantities[cow.id] ?? '')
                              }
                              onChange={(event) =>
                                isEditingThis
                                  ? setQuantity(event.target.value)
                                  : setBulkQuantities((current) => ({
                                      ...current,
                                      [cow.id]: event.target.value,
                                    }))
                              }
                              placeholder={isOpen ? '0.0' : t('donePlaceholder')}
                              className="field-input py-2 pr-9 font-mono text-sm font-semibold disabled:bg-ink-50 disabled:text-ink-400"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-ink-400">
                              {unitL}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Submit & Feedback */}
                <div className="flex flex-col gap-3 border-t border-ink-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs">
                    {formMessage ? (
                      <span
                        className={`font-semibold ${
                          formIsError ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {formMessage}
                      </span>
                    ) : (
                      <span className="text-ink-400">
                        {t('entryRecordedFor', {
                          date: selectedDayDate,
                          session: sessionLabel,
                        })}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {editingRecordKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecordKey(null);
                          setQuantity('');
                        }}
                        className="btn-secondary min-h-10 px-4 text-xs"
                      >
                        {t('cancel')}
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={
                        (!editingRecordKey &&
                          !Object.values(bulkQuantities).some((value) => value.trim())) ||
                        isSaving
                      }
                      className="btn-primary min-h-10 px-6 font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      <span>
                        {isSaving
                          ? t('saving')
                          : editingRecordKey
                          ? t('updateMilkRecord')
                          : t('saveAllEntries')}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Daily Individual Cow Collection Table */}
          <div className="panel overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-ink-100 bg-ink-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-pooja-800" />
                  <h3 className="text-sm font-semibold tracking-tight text-ink-900 sm:text-base">
                    {t('dailyCowCollectionHeading')}
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-ink-500">
                  {format(parseISO(selectedDayDate), 'EEEE, dd MMMM yyyy')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevDay}
                  className="inline-flex items-center justify-center rounded-lg border border-ink-200 bg-white p-1.5 text-ink-700 transition hover:bg-ink-100"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <input
                  type="date"
                  value={selectedDayDate}
                  onChange={(e) => {
                    setSelectedDayDate(e.target.value);
                    setEditingRecordKey(null);
                  }}
                  className="rounded-lg border border-ink-200 bg-white px-2.5 py-1 text-xs font-semibold text-ink-800 outline-none focus:border-pooja-600 focus:ring-1 focus:ring-pooja-600"
                />
                <button
                  type="button"
                  onClick={handleNextDay}
                  className="inline-flex items-center justify-center rounded-lg border border-ink-200 bg-white p-1.5 text-ink-700 transition hover:bg-ink-100"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDayDate(localDate())}
                  className="rounded-lg border border-pooja-600 bg-pooja-50 px-2.5 py-1 text-xs font-semibold text-pooja-800 transition hover:bg-pooja-100"
                >
                  {t('today')}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table min-w-[700px] text-xs">
                <thead>
                  <tr>
                    <th className="w-10 text-center">#</th>
                    <th>{t('cowGroupCol')}</th>
                    <th>{t('morningMilkCol')}</th>
                    <th>{t('eveningMilkCol')}</th>
                    <th className="font-bold text-pooja-800">{t('dayTotalCol')}</th>
                    <th>{t('statusCol')}</th>
                    <th className="text-right">{t('quickActionCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyCowCollection.map((row, index) => (
                    <tr key={row.cow.id} className="transition hover:bg-ink-50/70">
                      <td className="text-center font-mono text-ink-400">{index + 1}</td>
                      <td>
                        <span className="rounded-md bg-pooja-100/70 px-2 py-0.5 font-mono text-xs font-bold text-pooja-900">
                          {row.cow.name}
                        </span>
                      </td>
                      <td>
                        {row.morningQty !== null ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickAddSession(row.cow, 'morning', row.morningQty)
                              }
                              className="font-mono text-sm font-semibold text-ink-900 hover:text-pooja-700"
                            >
                              {litres(row.morningQty)}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteRecord(
                                  row.cow.id,
                                  selectedDayDate,
                                  'morning'
                                )
                              }
                              className="text-ink-300 transition hover:text-rose-600"
                              title={t('delete')}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickAddSession(row.cow, 'morning')}
                            className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100"
                          >
                            <Plus className="h-3 w-3" /> {t('addAM')}
                          </button>
                        )}
                      </td>
                      <td>
                        {row.eveningQty !== null ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickAddSession(row.cow, 'evening', row.eveningQty)
                              }
                              className="font-mono text-sm font-semibold text-ink-900 hover:text-pooja-700"
                            >
                              {litres(row.eveningQty)}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteRecord(
                                  row.cow.id,
                                  selectedDayDate,
                                  'evening'
                                )
                              }
                              className="text-ink-300 transition hover:text-rose-600"
                              title={t('delete')}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickAddSession(row.cow, 'evening')}
                            className="inline-flex items-center gap-1 rounded bg-dairy-50 px-2 py-0.5 text-[11px] font-semibold text-dairy-700 transition hover:bg-dairy-100"
                          >
                            <Plus className="h-3 w-3" /> {t('addPM')}
                          </button>
                        )}
                      </td>
                      <td>
                        <span
                          className={`font-mono text-sm font-bold ${
                            row.totalQty > 0 ? 'text-pooja-800' : 'text-ink-300'
                          }`}
                        >
                          {row.totalQty > 0 ? litres(row.totalQty) : '—'}
                        </span>
                      </td>
                      <td>
                        {row.status === 'full' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-pooja-100 px-2 py-0.5 text-[10px] font-bold text-pooja-800">
                            <CheckCircle2 className="h-3 w-3" /> {t('bothMilked')}
                          </span>
                        )}
                        {row.status === 'morning_only' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3" /> {t('amOnly')}
                          </span>
                        )}
                        {row.status === 'evening_only' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-dairy-100 px-2 py-0.5 text-[10px] font-semibold text-dairy-700">
                            <Clock className="h-3 w-3" /> {t('pmOnly')}
                          </span>
                        )}
                        {row.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-500">
                            {t('pending')}
                          </span>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEntryCowId(row.cow.id);
                              setSelectedCow(row.cow.name);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-xs font-semibold text-pooja-700 transition hover:text-pooja-900"
                          >
                            {t('enterMilk')}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setCowToDelete(row.cow)}
                              className="rounded-md p-1 text-ink-300 transition hover:bg-rose-50 hover:text-rose-600"
                              title={t('delete')}
                              aria-label={`${t('delete')} ${row.cow.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-ink-200 bg-ink-50/90 font-bold text-ink-900">
                  <tr>
                    <td colSpan={2} className="uppercase tracking-wider text-ink-700">
                      {t('allCowsDayTotal')}
                    </td>
                    <td className="font-mono text-sm text-amber-900">
                      {litres(dailyTotals.morningTotal)}
                    </td>
                    <td className="font-mono text-sm text-dairy-700">
                      {litres(dailyTotals.eveningTotal)}
                    </td>
                    <td className="font-mono text-base font-extrabold text-pooja-800">
                      {litres(dailyTotals.dayTotal)}
                    </td>
                    <td
                      colSpan={2}
                      className="text-right text-[11px] font-normal text-ink-500"
                    >
                      {dailyTotals.milkedCowsCount} / {dailyTotals.totalCowsCount}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: HISTORY & TOTALS (admin only)                              */}
      {/* ================================================================= */}
      {isAdmin && activeTab === 'history' && (
        <div className="space-y-5">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink-900">{t('allCowsLifetime')}</h3>
              <span className="shrink-0 rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-semibold text-ink-600">
                ₹{overallAvgRate.toFixed(2)}/{unitL}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                title={t('avgDaily')}
                value={allCowsLifetimeStats.dailyAverage.toFixed(1)}
                unit={unitL}
                subtitle={t('allTime')}
                icon={<Sparkles className="h-4 w-4" />}
                tone="blue"
              />
              <StatCard
                title={t('totalMilk')}
                value={allCowsLifetimeStats.totalMilk.toFixed(1)}
                unit={unitL}
                subtitle={t('allTime')}
                icon={<Droplets className="h-4 w-4" />}
                tone="green"
              />
              <StatCard
                title={t('totalRevenue')}
                value={`₹${allCowsLifetimeStats.revenue.toLocaleString('en-IN', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}`}
                subtitle={`@ ₹${overallAvgRate.toFixed(2)}/${unitL}`}
                icon={<Coins className="h-4 w-4" />}
                tone="orange"
              />
              <StatCard
                title={t('avgRevenuePerDay')}
                value={`₹${(
                  allCowsLifetimeStats.dailyAverage * overallAvgRate
                ).toLocaleString('en-IN', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}`}
                subtitle={t('allTime')}
                icon={<TrendingUp className="h-4 w-4" />}
                tone="amber"
              />
            </div>
          </section>

          {/* Cow selector */}
          <div className="panel p-4">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-400">
              {t('selectCowLabel')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {cows.map((cow) => {
                const isSelected = selectedCow === cow.name;
                return (
                  <button
                    key={cow.id}
                    type="button"
                    onClick={() => setSelectedCow(cow.name)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? 'bg-pooja-600 text-white shadow-xs'
                        : 'border border-ink-200 bg-white text-ink-600 hover:bg-ink-50'
                    }`}
                  >
                    {cow.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected cow lifetime stats */}
          {selectedCow && (
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-ink-900">
                {selectedCow} — {t('allTime')}
              </h3>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  title={t('avgDaily')}
                  value={cowLifetimeStats.avgDaily.toFixed(1)}
                  unit={unitL}
                  subtitle={`${cowLifetimeStats.milkingDaysCount} ${t('days')}`}
                  icon={<Sparkles className="h-4 w-4" />}
                  tone="amber"
                />
                <StatCard
                  title={t('totalMilk')}
                  value={cowLifetimeStats.grandTotal.toFixed(1)}
                  unit={unitL}
                  subtitle={
                    cowLifetimeStats.firstMilkingDate
                      ? format(parseISO(cowLifetimeStats.firstMilkingDate), 'dd MMM yyyy')
                      : '—'
                  }
                  icon={<Droplets className="h-4 w-4" />}
                  tone="green"
                />
                <StatCard
                  title={t('totalRevenue')}
                  value={`₹${cowRevenue.toLocaleString('en-IN', {
                    maximumFractionDigits: 0,
                  })}`}
                  subtitle={`@ ₹${overallAvgRate.toFixed(2)}/${unitL}`}
                  icon={<Coins className="h-4 w-4" />}
                  tone="orange"
                />
                <StatCard
                  title={t('avgRevenuePerDay')}
                  value={`₹${cowDailyRevenue.toLocaleString('en-IN', {
                    maximumFractionDigits: 0,
                  })}`}
                  subtitle={t('allTime')}
                  icon={<TrendingUp className="h-4 w-4" />}
                  tone="blue"
                />
              </div>
            </section>
          )}

          {/* Trend Chart */}
          <div className="panel mx-auto w-full max-w-5xl p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-ink-900">
                  {t('milkCollectionTrend')}
                </h3>
                <p className="mt-1 text-xs text-ink-500">
                  {selectedCow} ·{' '}
                  {chartMonth === 'all'
                    ? t('allTime')
                    : format(parseISO(`${chartMonth}-01`), 'MMMM yyyy')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-600">
                  {t('graphPeriod')}
                  <select
                    value={chartMonth}
                    onChange={(event) => setChartMonth(event.target.value)}
                    className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-800 focus:border-pooja-600 focus:outline-none"
                  >
                    <option value="all">{t('allTime')}</option>
                    {chartMonths.map((value) => (
                      <option key={value} value={value}>
                        {format(parseISO(`${value}-01`), 'MMMM yyyy')}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-600">
                  {t('graphType')}
                  <select
                    value={chartType}
                    onChange={(event) =>
                      setChartType(event.target.value as 'line' | 'bar')
                    }
                    className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-800 focus:border-pooja-600 focus:outline-none"
                  >
                    <option value="line">{t('lineGraph')}</option>
                    <option value="bar">{t('barGraph')}</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-pooja-100 bg-pooja-50 px-4 py-3">
                <p className="text-xs font-semibold text-pooja-700">{t('highestDaily')}</p>
                <p className="mt-1 text-lg font-bold text-pooja-900">
                  {cowMilkExtremes.highest
                    ? `${cowMilkExtremes.highest.milk.toFixed(1)} ${unitL}`
                    : '—'}
                </p>
                <p className="text-xs text-pooja-700">
                  {cowMilkExtremes.highest
                    ? format(parseISO(cowMilkExtremes.highest.date), 'dd MMM yyyy')
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-amber-100 bg-amber-50 px-4 py-3">
                <p className="text-xs font-semibold text-amber-700">{t('lowestDaily')}</p>
                <p className="mt-1 text-lg font-bold text-amber-900">
                  {cowMilkExtremes.lowest
                    ? `${cowMilkExtremes.lowest.milk.toFixed(1)} ${unitL}`
                    : '—'}
                </p>
                <p className="text-xs text-amber-700">
                  {cowMilkExtremes.lowest
                    ? format(parseISO(cowMilkExtremes.lowest.date), 'dd MMM yyyy')
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-dairy-100 bg-dairy-50 px-4 py-3">
                <p className="text-xs font-semibold text-dairy-700">{t('avgDaily')}</p>
                <p className="mt-1 text-lg font-bold text-dairy-700">
                  {cowMilkExtremes.average !== null
                    ? `${cowMilkExtremes.average.toFixed(1)} ${unitL}`
                    : '—'}
                </p>
                <p className="text-xs text-dairy-700">
                  {cowMilkChart.length} {t('days')}
                </p>
              </div>
            </div>

            {cowMilkChart.length === 0 ? (
              <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-ink-200 text-center text-sm text-ink-400">
                {t('noRecordsPeriod')}
              </div>
            ) : (
              <div className="mx-auto h-[260px] w-full max-w-2xl">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'bar' ? (
                    <BarChart
                      data={cowMilkChart}
                      margin={{ top: 10, right: 18, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        tickFormatter={(value) =>
                          format(parseISO(String(value)), 'dd MMM yy')
                        }
                        interval="preserveStartEnd"
                        minTickGap={28}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b' }} width={48} />
                      <Tooltip
                        labelFormatter={(value) =>
                          format(parseISO(String(value)), 'dd MMM yyyy')
                        }
                        formatter={(value, name) => [
                          `${Number(value).toFixed(1)} ${unitL}`,
                          String(name),
                        ]}
                      />
                      <Bar
                        dataKey="milk"
                        name={selectedCow}
                        fill="#ea580c"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  ) : (
                    <LineChart
                      data={cowMilkChart}
                      margin={{ top: 10, right: 18, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        tickFormatter={(value) =>
                          format(parseISO(String(value)), 'dd MMM yy')
                        }
                        interval="preserveStartEnd"
                        minTickGap={28}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b' }} width={48} />
                      <Tooltip
                        labelFormatter={(value) =>
                          format(parseISO(String(value)), 'dd MMM yyyy')
                        }
                        formatter={(value, name) => [
                          `${Number(value).toFixed(1)} ${unitL}`,
                          String(name),
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="milk"
                        name={selectedCow}
                        stroke="#ea580c"
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Day-by-Day History Table */}
          <div className="panel overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-ink-100 bg-ink-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h4 className="text-sm font-semibold tracking-tight text-ink-900 sm:text-base">
                  {t('dayByDayHistory')}
                </h4>
                <p className="mt-0.5 text-xs text-ink-500">
                  {format(parseISO(`${month}-01`), 'MMMM yyyy')}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs font-semibold text-ink-600">
                  {t('selectMonth')}:
                </span>
                <div className="relative">
                  <CalendarRange className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-400" />
                  <input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="rounded-lg border border-ink-200 bg-white py-1.5 pl-8 pr-3 text-xs font-semibold text-ink-800 outline-none focus:border-pooja-600 focus:ring-1 focus:ring-pooja-600"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table min-w-[680px] text-xs">
                <thead>
                  <tr>
                    <th className="whitespace-nowrap">{t('date')}</th>
                    {cows.map((cow) => (
                      <th key={cow.id} className="whitespace-nowrap text-center">
                        {cow.name}
                      </th>
                    ))}
                    <th className="whitespace-nowrap text-center font-bold text-pooja-800">
                      {t('allCowsDayTotal')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {historyRows.map((day) => (
                    <tr key={day.date} className="transition hover:bg-ink-50/60">
                      <td className="whitespace-nowrap font-medium text-ink-800">
                        {format(parseISO(day.date), 'dd MMM yyyy (EEE)')}
                      </td>
                      {cows.map((cow) => (
                        <td key={cow.id} className="text-center font-mono">
                          {litres(day.groupTotals[cow.name])}
                        </td>
                      ))}
                      <td className="text-center font-mono font-bold text-pooja-800">
                        {litres(day.dayTotal)}
                      </td>
                    </tr>
                  ))}
                  {historyRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={cows.length + 2}
                        className="px-4 py-10 text-center text-ink-400"
                      >
                        {t('noRecordsPeriod')}
                      </td>
                    </tr>
                  )}
                </tbody>
                {historyRows.length > 0 && (
                  <tfoot className="border-t-2 border-ink-200 bg-ink-50/90 font-bold text-ink-900">
                    <tr>
                      <td className="whitespace-nowrap">{t('monthTotal')}</td>
                      {cows.map((cow) => (
                        <td key={cow.id} className="text-center font-mono">
                          {litres(monthTotals.groupTotals[cow.name])}
                        </td>
                      ))}
                      <td className="text-center font-mono font-extrabold text-pooja-900">
                        {litres(monthTotals.dayTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Delete Cow Confirmation Modal */}
      {cowToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-ink-200 bg-white p-6 shadow-2xl">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-ink-900">
              {t('cowDeleteTitle', { name: cowToDelete.name })}
            </h3>
            <p className="mt-2 text-sm text-ink-600">
              {t('cowDeleteConfirm', { name: cowToDelete.name })}
            </p>
            {cows.length === 1 && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                {t('cowDeleteLastWarning')}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isDeletingCow}
                onClick={() => setCowToDelete(null)}
                className="btn-secondary min-h-10 px-4"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingCow}
                onClick={() => void handleConfirmDeleteCow()}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                {isDeletingCow ? t('deleting') : t('delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
