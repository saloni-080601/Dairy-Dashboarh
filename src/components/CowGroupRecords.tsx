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
  Calendar,
  CalendarRange,
  Plus,
  Trash2,
  Sun,
  Moon,
  Droplets,
  CheckCircle2,
  Clock,
  Users,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Coins,
  TrendingUp,
} from 'lucide-react';
import { useDairy } from '../context/DairyContext';
import {
  createCowProfile,
  CowMilkRecord as ApiCowMilkRecord,
  fetchCowCollection,
  saveCowMilkRecord as saveCowMilkRecordApi,
  getSupabaseClient,
} from '../lib/supabase';

interface CowProfile {
  id: string;
  name: string;
}

interface CowMilkRecord extends Omit<ApiCowMilkRecord, 'cow_id'> {
  id: string;
  cowId: string;
}

function localDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

const litres = (value: number | null | undefined) => (value == null ? '—' : `${value.toFixed(1)} L`);

const STORAGE_KEY_COWS = 'dairy_cows_list';
const STORAGE_KEY_COW_RECORDS = 'dairy_cow_records';

function removeSeededCowSheetData() {
  try {
    const storedRecords = localStorage.getItem(STORAGE_KEY_COW_RECORDS);
    const records = storedRecords ? JSON.parse(storedRecords) as CowMilkRecord[] : [];
    const userRecords = Array.isArray(records) ? records.filter(record => !record.id.startsWith('seed-')) : [];
    localStorage.setItem(STORAGE_KEY_COW_RECORDS, JSON.stringify(userRecords));

    const storedCows = localStorage.getItem(STORAGE_KEY_COWS);
    const cows = storedCows ? JSON.parse(storedCows) as CowProfile[] : [];
    if (Array.isArray(cows)) {
      const userCowIds = new Set(userRecords.map(record => record.cowId));
      const remainingCows = cows.filter(cow => !/^sheet-G(?:1|2|3|4|6|7|8)$/.test(cow.id) || userCowIds.has(cow.id));
      localStorage.setItem(STORAGE_KEY_COWS, JSON.stringify(remainingCows));
    }
  } catch {
    // Keep malformed legacy data intact; it is no longer used by the Cow Sheet.
  }
}

export const CowGroupRecords: React.FC = () => {
  const { dailyRecords, rateSettings } = useDairy();
  const [activeTab, setActiveTab] = useState<'daily' | 'history'>('daily');

  // All-months total average rate per litre calculated from milk records
  const overallAvgRate = useMemo(() => {
    let totalLitres = 0;
    let totalAmount = 0;
    for (const r of dailyRecords) {
      totalLitres += r.totalQuantity || 0;
      totalAmount += r.totalAmount || 0;
    }
    if (totalLitres > 0) {
      return Number((totalAmount / totalLitres).toFixed(2));
    }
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

  // Cow states
  const [cows, setCows] = useState<CowProfile[]>([]);
  const [selectedCow, setSelectedCow] = useState<string>('');
  const [cowName, setCowName] = useState('');
  const [cowRecords, setCowRecords] = useState<CowMilkRecord[]>([]);

  // Form states
  const [entryCowId, setEntryCowId] = useState('');
  const [entrySession, setEntrySession] = useState<'morning' | 'evening'>('morning');
  const [sessionPickerOpen, setSessionPickerOpen] = useState(true);
  const [editingRecordKey, setEditingRecordKey] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [bulkQuantities, setBulkQuantities] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [showAddCow, setShowAddCow] = useState(false);

  const availableCows = useMemo(() => cows.filter(cow => {
    const record = cowRecords.find(item => item.cowId === cow.id && item.date === selectedDayDate && item.session === entrySession);
    return !record || record.id === editingRecordKey;
  }), [cows, cowRecords, selectedDayDate, entrySession, editingRecordKey]);

  const savedForSelectedSession = useMemo(() => cowRecords.filter(record =>
    record.date === selectedDayDate && record.session === entrySession
  ), [cowRecords, selectedDayDate, entrySession]);

  useEffect(() => {
    if (!availableCows.some(cow => cow.id === entryCowId)) setEntryCowId(availableCows[0]?.id ?? '');
  }, [availableCows, entryCowId]);

  useEffect(() => {
    setBulkQuantities({});
  }, [selectedDayDate, entrySession]);

  // Load cows and records from Supabase only; never create local demo rows.
  useEffect(() => {
    let isActive = true;
    const load = async () => {
      setIsLoading(true);
      removeSeededCowSheetData();
      const result = await fetchCowCollection();
      if (!isActive) return;
      if (result.error) {
        setLoadError(result.error);
        setCows([]);
        setCowRecords([]);
        setIsLoading(false);
        return;
      }

      setLoadError('');
      const loadedCows: CowProfile[] = result.cows;
      const loadedRecords: CowMilkRecord[] = result.records.map(record => ({
        id: record.id,
        cowId: record.cow_id,
        date: record.date,
        session: record.session,
        quantity: record.quantity,
      }));

      setCows(loadedCows);
      setCowRecords(loadedRecords);
      if (loadedCows.length > 0) {
        setSelectedCow(current => (loadedCows.some(c => c.name === current) ? current : loadedCows[0].name));
        setEntryCowId(current => (loadedCows.some(c => c.id === current) ? current : loadedCows[0].id));
      }
      setIsLoading(false);
    };

    void load();
    return () => { isActive = false; };
  }, []);

  // -------------------------------------------------------------
  // TAB 1: Daily Collection Calculations (All cows on selected day)
  // -------------------------------------------------------------
  const dailyCowCollection = useMemo(() => {
    return cows.map(cow => {
      const morningRec = cowRecords.find(
        r => r.cowId === cow.id && r.date === selectedDayDate && r.session === 'morning'
      );
      const eveningRec = cowRecords.find(
        r => r.cowId === cow.id && r.date === selectedDayDate && r.session === 'evening'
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

      return {
        cow,
        morningQty,
        eveningQty,
        totalQty,
        hasMorning,
        hasEvening,
        status,
      };
    });
  }, [cows, cowRecords, selectedDayDate]);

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
      averagePerCow: milkedCowsCount > 0
        ? Number(((morningTotal + eveningTotal) / milkedCowsCount).toFixed(1))
        : 0,
      milkedCowsCount,
      totalCowsCount: cows.length,
    };
  }, [dailyCowCollection, cows.length]);

  // -------------------------------------------------------------
  // TAB 2: History & Month Calculations
  // -------------------------------------------------------------
  const historyRows = useMemo(() => {
    const cowNameById = new Map(cows.map(cow => [cow.id, cow.name]));
    const totalsByDate = new Map<string, Map<string, number>>();

    cowRecords
      .filter(record => record.date.startsWith(month))
      .forEach(record => {
        const cName = cowNameById.get(record.cowId) || record.cowId.replace('sheet-', '');
        if (!cName) return;
        if (!totalsByDate.has(record.date)) totalsByDate.set(record.date, new Map());
        const totalsForDate = totalsByDate.get(record.date)!;
        totalsForDate.set(cName, (totalsForDate.get(cName) ?? 0) + record.quantity);
      });

    return [...totalsByDate.keys()]
      .sort((a, b) => b.localeCompare(a))
      .map(date => {
        const totalsForDate = totalsByDate.get(date)!;
        const groupTotals: Record<string, number | null> = {};
        for (const cow of cows) {
          groupTotals[cow.name] = totalsForDate.get(cow.name) ?? null;
        }
        let dayTotal = 0;
        totalsForDate.forEach(value => { dayTotal += value; });
        return {
          date,
          groupTotals,
          dayTotal: Number(dayTotal.toFixed(1)),
        };
      });
  }, [month, cowRecords, cows]);

  const monthTotals = useMemo(() => {
    const groupTotals: Record<string, number> = {};
    for (const cow of cows) {
      const sum = historyRows.reduce((total, row) => total + (row.groupTotals[cow.name] ?? 0), 0);
      groupTotals[cow.name] = Number(sum.toFixed(1));
    }
    const dayTotal = Number(historyRows.reduce((total, row) => total + row.dayTotal, 0).toFixed(1));
    return { groupTotals, dayTotal };
  }, [historyRows, cows]);

  // Lifetime stats for the currently selected cow (from beginning to now)
  const cowLifetimeStats = useMemo(() => {
    const targetCow = cows.find(c => c.name === selectedCow);
    if (!targetCow) {
      return {
        morningTotal: 0,
        eveningTotal: 0,
        grandTotal: 0,
        milkingDaysCount: 0,
        avgDaily: 0,
        firstMilkingDate: null as string | null,
        lastMilkingDate: null as string | null,
      };
    }

    const recordsForCow = cowRecords.filter(r => r.cowId === targetCow.id);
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
    const avgDaily = milkingDaysCount > 0 ? Number((grandTotal / milkingDaysCount).toFixed(1)) : 0;
    const sortedDates = [...daysSet].sort();
    const firstMilkingDate = sortedDates[0] ?? null;
    const lastMilkingDate = sortedDates[sortedDates.length - 1] ?? null;

    return {
      morningTotal: Number(mSum.toFixed(1)),
      eveningTotal: Number(eSum.toFixed(1)),
      grandTotal: Number(grandTotal.toFixed(1)),
      milkingDaysCount,
      avgDaily,
      firstMilkingDate,
      lastMilkingDate,
    };
  }, [cows, cowRecords, selectedCow]);

  // Revenue calculations based on overall average rate per litre
  const cowRevenue = useMemo(() => {
    return Number((cowLifetimeStats.grandTotal * overallAvgRate).toFixed(2));
  }, [cowLifetimeStats.grandTotal, overallAvgRate]);

  const cowDailyRevenue = useMemo(() => {
    return Number((cowLifetimeStats.avgDaily * overallAvgRate).toFixed(2));
  }, [cowLifetimeStats.avgDaily, overallAvgRate]);

  const allCowsLifetimeStats = useMemo(() => {
    const totalMilk = cowRecords.reduce((total, record) => total + record.quantity, 0);
    const milkingDays = new Set(cowRecords.map(record => record.date)).size;
    const dailyAverage = milkingDays > 0 ? Number((totalMilk / milkingDays).toFixed(1)) : 0;
    return {
      totalMilk: Number(totalMilk.toFixed(1)),
      dailyAverage,
      revenue: Number((totalMilk * overallAvgRate).toFixed(2)),
    };
  }, [cowRecords, overallAvgRate]);

  const chartCow = cows.find(cow => cow.name === selectedCow);
  const chartMonths = useMemo(() => {
    return Array.from(new Set(cowRecords
      .filter(record => !chartCow || record.cowId === chartCow.id)
      .map(record => record.date.slice(0, 7))))
      .sort((a, b) => b.localeCompare(a));
  }, [chartCow, cowRecords]);

  const cowMilkChart = useMemo(() => {
    if (!chartCow) return [];
    const relevantRecords = cowRecords.filter(record =>
      record.cowId === chartCow.id && (chartMonth === 'all' || record.date.startsWith(chartMonth))
    );
    const totalsByDate = new Map<string, number>();
    for (const record of relevantRecords) {
      totalsByDate.set(record.date, (totalsByDate.get(record.date) ?? 0) + record.quantity);
    }
    return [...totalsByDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, milk]) => ({ date, milk: Number(milk.toFixed(1)) }));
  }, [chartCow, chartMonth, cowRecords]);

  const cowMilkExtremes = useMemo(() => {
    if (cowMilkChart.length === 0) return { highest: null, lowest: null, average: null };
    const average = cowMilkChart.reduce((total, entry) => total + entry.milk, 0) / cowMilkChart.length;
    return {
      highest: cowMilkChart.reduce((best, entry) => entry.milk > best.milk ? entry : best),
      lowest: cowMilkChart.reduce((best, entry) => entry.milk < best.milk ? entry : best),
      average: Number(average.toFixed(1)),
    };
  }, [cowMilkChart]);

  // -------------------------------------------------------------
  // Actions: Save Cow, Save Milk Record, Delete Record
  // -------------------------------------------------------------
  const saveCow = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = cowName.trim().toUpperCase();
    if (!name) return;
    if (cows.some(cow => cow.name.toLowerCase() === name.toLowerCase())) {
      setFormMessage('This cow is already added.');
      return;
    }
    setIsSaving(true);
    const result = await createCowProfile(name);
    setIsSaving(false);
    if (result.error || !result.cow) {
      setFormMessage(result.error || 'Could not save cow to Supabase.');
      return;
    }

    const newCow: CowProfile = result.cow;
    const updatedCows = [...cows, newCow];
    setCows(updatedCows);

    setEntryCowId(newCow.id);
    setSelectedCow(newCow.name);
    setCowName('');
    setShowAddCow(false);
    setFormMessage(`${newCow.name} was added.`);
  };

  const saveCowMilk = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!editingRecordKey) {
      const entries = availableCows
        .map(cow => ({ cow, quantity: Number(bulkQuantities[cow.id]) }))
        .filter(item => bulkQuantities[item.cow.id]?.trim() && Number.isFinite(item.quantity) && item.quantity > 0);
      if (!entries.length) {
        setFormMessage('Enter milk quantity for at least one available cow.');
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
          savedRecords.push({ id: result.record.id, cowId: result.record.cow_id, date: result.record.date, session: result.record.session, quantity: result.record.quantity });
        } else {
          saveErrors.push(`${item.cow.name}: ${result.error || 'Supabase save failed.'}`);
        }
      }
      setIsSaving(false);
      setCowRecords(current => {
        const savedKeys = new Set(savedRecords.map(record => `${record.cowId}:${record.date}:${record.session}`));
        return [...savedRecords, ...current.filter(record => !savedKeys.has(`${record.cowId}:${record.date}:${record.session}`))];
      });
      setBulkQuantities({});
      setFormMessage(saveErrors.length
        ? `${savedRecords.length} saved; ${saveErrors.join(' ')}`
        : `Saved ${savedRecords.length} ${entrySession} entr${savedRecords.length === 1 ? 'y' : 'ies'} for ${selectedDayDate}.`);
      return;
    }

    const milkQuantity = Number(quantity);
    if (!Number.isFinite(milkQuantity) || milkQuantity <= 0) {
      setFormMessage('Enter a milk quantity greater than 0.');
      return;
    }

    const targetCow = cows.find(cow => cow.id === entryCowId);
    if (!targetCow) {
      setFormMessage('Select a cow first.');
      return;
    }

    const duplicate = cowRecords.find(record => record.cowId === entryCowId
      && record.date === selectedDayDate && record.session === entrySession);
    if (duplicate && duplicate.id !== editingRecordKey) {
      setFormMessage(`${targetCow.name} already has a ${entrySession} entry for this date. Delete or edit it first.`);
      return;
    }

    setIsSaving(true);
    const result = await saveCowMilkRecordApi({
      cow_id: entryCowId,
      date: selectedDayDate,
      session: entrySession,
      quantity: milkQuantity,
    });
    setIsSaving(false);
    if (!result.record) {
      setFormMessage(result.error || 'Could not save milk record to Supabase.');
      return;
    }

    const saved: CowMilkRecord = {
      id: result.record.id,
      cowId: result.record.cow_id,
      date: result.record.date,
      session: result.record.session,
      quantity: result.record.quantity,
    };

    setCowRecords(current => {
      const filtered = current.filter(
        record => !(record.cowId === saved.cowId && record.date === saved.date && record.session === saved.session)
      );
      return [saved, ...filtered];
    });

    setSelectedCow(targetCow.name);
    setQuantity('');
    setEditingRecordKey(null);
    setFormMessage(`Saved ${milkQuantity} L of ${entrySession} milk for ${targetCow.name}.`);
  };

  const handleQuickAddSession = (cow: CowProfile, session: 'morning' | 'evening', existingQty?: number | null) => {
    const existing = cowRecords.find(record => record.cowId === cow.id && record.date === selectedDayDate && record.session === session);
    setEntryCowId(cow.id);
    setSelectedCow(cow.name);
    setEntrySession(session);
    setQuantity(existingQty ? String(existingQty) : '');
    setEditingRecordKey(existing?.id ?? null);
    // Scroll smoothly to form if needed
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRecord = async (cowId: string, date: string, session: 'morning' | 'evening') => {
    if (!window.confirm(`Delete this ${session} record?`)) return;

    const client = getSupabaseClient();
    if (!client) {
      setFormMessage('Supabase connection is required to delete cow milk records.');
      return;
    }
    const { error } = await client.from('cow_milk_records').delete().match({ cow_id: cowId, date, session });
    if (error) {
      setFormMessage(error.message);
      return;
    }

    setCowRecords(current => current.filter(
      r => !(r.cowId === cowId && r.date === date && r.session === session)
    ));
    setFormMessage('Record deleted.');
  };

  const handlePrevDay = () => {
    try {
      const parsed = parseISO(selectedDayDate);
      setSelectedDayDate(format(subDays(parsed, 1), 'yyyy-MM-dd'));
    } catch {
      // Fallback
    }
  };

  const handleNextDay = () => {
    try {
      const parsed = parseISO(selectedDayDate);
      setSelectedDayDate(format(addDays(parsed, 1), 'yyyy-MM-dd'));
    } catch {
      // Fallback
    }
  };

  return (
    <div className="space-y-5">
      {/* Tab Switcher */}
      <div className="flex gap-1 rounded-xl bg-ink-100 p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
            activeTab === 'daily'
              ? 'bg-white text-ink-900 shadow-sm'
              : 'text-ink-600 hover:text-ink-900 hover:bg-white/50'
          }`}
        >
          <Calendar className="h-4 w-4 text-forest-800" />
          <span>Daily Collection &amp; Entry</span>
          <span className="hidden rounded-full bg-forest-100 px-2 py-0.5 text-[10px] font-bold text-forest-800 sm:inline">
            Form &amp; All Cows
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
            activeTab === 'history'
              ? 'bg-white text-ink-900 shadow-sm'
              : 'text-ink-600 hover:text-ink-900 hover:bg-white/50'
          }`}
        >
          <CalendarRange className="h-4 w-4 text-forest-800" />
          <span>Cow Collection History &amp; Totals</span>
          <span className="hidden rounded-full bg-ink-200 px-2 py-0.5 text-[10px] font-bold text-ink-700 sm:inline">
            Monthly
          </span>
        </button>
      </div>

      {loadError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          Could not sync with Supabase: {loadError}. A local copy is being used in this browser.
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: DAILY COLLECTION & ENTRY (Entry Form + All Cows Daily Collection) */}
      {/* ========================================================================= */}
      {activeTab === 'daily' && (
        <div className="space-y-6">
          {/* Top Form Panel */}
          <div className="panel overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-ink-100 bg-forest-800 px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-forest-200">
                  Daily Logging
                </p>
                <h3 className="mt-0.5 text-base font-semibold tracking-tight text-white">
                  Cow Milk Entry Form
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-forest-100">
                  {cows.length} Cows registered
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddCow(!showAddCow)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-forest-900 transition hover:bg-forest-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{showAddCow ? 'Close' : 'Add Cow'}</span>
                </button>
              </div>
            </div>

            {/* Quick Register Cow Drawer */}
            {showAddCow && (
              <div className="border-b border-ink-200 bg-forest-50/50 p-4">
                <div className="mx-auto max-w-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-forest-900">
                      Register new cow (e.g. G9, G10, Ganga)
                    </span>
                    <span className="text-[11px] text-ink-500">Auto-saved to list</span>
                  </div>
                  <form onSubmit={saveCow} className="flex gap-2">
                    <input
                      required
                      value={cowName}
                      onChange={e => setCowName(e.target.value)}
                      placeholder="Cow ID / Name (e.g. G9)"
                      className="field-input py-2 text-sm flex-1 font-sans"
                    />
                    <button
                      type="submit"
                      disabled={isLoading || isSaving}
                      className="btn-primary py-2 text-xs font-semibold shrink-0"
                    >
                      <Plus className="h-4 w-4" /> Save Cow
                    </button>
                  </form>
                </div>
              </div>
            )}

            <div className="p-5">
              <form onSubmit={saveCowMilk} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
                  {/* Date Input */}
                  <div>
                    <label className="field-label flex items-center justify-between">
                      <span>Collection Date</span>
                      <button
                        type="button"
                        onClick={() => setSelectedDayDate(localDate())}
                        className="text-[10px] font-semibold text-forest-700 hover:underline"
                      >
                        Today
                      </button>
                    </label>
                    <input
                      required
                      type="date"
                      value={selectedDayDate}
                      onChange={e => { setSelectedDayDate(e.target.value); setEditingRecordKey(null); }}
                      className="field-input font-sans text-xs"
                    />
                  </div>

                  {/* Session Toggle */}
                  <div>
                    <label className="field-label">Session</label>
                    {sessionPickerOpen ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => { setEntrySession('morning'); setSessionPickerOpen(false); setEditingRecordKey(null); setQuantity(''); setBulkQuantities({}); }}
                          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition ${entrySession === 'morning' ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300' : 'border border-ink-200 bg-white text-ink-600 hover:bg-amber-50'}`}
                        >
                          <Sun className="h-4 w-4 text-amber-600" /> Morning
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEntrySession('evening'); setSessionPickerOpen(false); setEditingRecordKey(null); setQuantity(''); setBulkQuantities({}); }}
                          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition ${entrySession === 'evening' ? 'bg-indigo-100 text-indigo-900 ring-1 ring-indigo-300' : 'border border-ink-200 bg-white text-ink-600 hover:bg-indigo-50'}`}
                        >
                          <Moon className="h-4 w-4 text-indigo-600" /> Evening
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSessionPickerOpen(true)}
                        className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition ${entrySession === 'morning' ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300 hover:bg-amber-200' : 'bg-indigo-100 text-indigo-900 ring-1 ring-indigo-300 hover:bg-indigo-200'}`}
                        aria-label={`Selected ${entrySession}. Tap to change session.`}
                      >
                        {entrySession === 'morning' ? <Sun className="h-4 w-4 text-amber-600" /> : <Moon className="h-4 w-4 text-indigo-600" />}
                        <span>{entrySession === 'morning' ? 'Morning' : 'Evening'}</span>
                        <span className="text-xs font-medium opacity-70">· Tap to change</span>
                      </button>
                    )}
                  </div>

                </div>

                {savedForSelectedSession.length > 0 && !editingRecordKey && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950" role="status">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <p>
                      <span className="font-bold">इस तारीख की {entrySession === 'morning' ? 'Morning' : 'Evening'} एंट्री पहले से दर्ज है</span>
                      {' '}({savedForSelectedSession.length} गायों की)। मौजूदा एंट्री बदलने के लिए नीचे Daily Collection table में quantity पर टैप करें; हटाने के लिए delete बटन दबाएँ।
                    </p>
                  </div>
                )}

                {/* Bulk quantity entry for every cow in this collection */}
                <div className="rounded-xl border border-ink-100 bg-ink-50/60 p-4">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-ink-800">
                      {editingRecordKey ? `Edit ${selectedCow} ${entrySession} entry` : `Enter ${entrySession} litres for all cows`}
                    </span>
                    <span className="text-[10px] text-ink-500">Fill any number of rows, then save together</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {(editingRecordKey ? cows.filter(cow => cow.id === entryCowId) : availableCows).map(cow => {
                      const existing = cowRecords.find(record => record.cowId === cow.id && record.date === selectedDayDate && record.session === entrySession);
                      const isEditingThis = existing?.id === editingRecordKey;
                      const isOpen = !existing || isEditingThis;
                      const lockedForEdit = Boolean(editingRecordKey && !isEditingThis);
                      return (
                        <label key={cow.id} className={`rounded-lg border p-2.5 ${isOpen ? 'border-ink-200 bg-white' : 'border-forest-100 bg-forest-50/70'}`}>
                          <span className="mb-1.5 flex items-center justify-between text-xs font-bold text-ink-800">
                            {cow.name}
                            {existing && !isEditingThis && <span className="text-[10px] font-semibold text-forest-700">Saved · {existing.quantity} L</span>}
                          </span>
                          <span className="relative block">
                            <input
                              type="number"
                              min="0.1"
                              step="0.1"
                              inputMode="decimal"
                              disabled={!isOpen || lockedForEdit || isSaving}
                              value={isEditingThis ? quantity : (bulkQuantities[cow.id] ?? '')}
                              onChange={event => isEditingThis
                                ? setQuantity(event.target.value)
                                : setBulkQuantities(current => ({ ...current, [cow.id]: event.target.value }))}
                              placeholder={isOpen ? '0.0' : 'Done'}
                              className="field-input pr-8 py-2 font-mono text-sm font-semibold disabled:bg-ink-50 disabled:text-ink-400"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-ink-400">L</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Submit button & feedback */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-ink-100">
                  <div className="text-xs">
                    {formMessage ? (
                      <span
                        className={`font-semibold ${
                          formMessage.includes('already') || formMessage.startsWith('Enter') || formMessage.startsWith('Select') || formMessage.includes('error')
                            ? 'text-red-600'
                            : 'text-forest-800'
                        }`}
                      >
                        {formMessage}
                      </span>
                    ) : (
                      <span className="text-ink-400">
                        Entry will be recorded for {selectedDayDate} ({entrySession}).
                      </span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={(!editingRecordKey && !Object.values(bulkQuantities).some(value => value.trim())) || isLoading || isSaving}
                    className="btn-primary min-h-10 px-6 font-semibold"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSaving ? 'Saving…' : editingRecordKey ? 'Update Milk Record' : 'Save All Entries'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* ========================================================= */}
          {/* DAILY COLLECTION TABLE: ALL COWS TOGETHER (G1, G2, G3...) */}
          {/* ========================================================= */}
          <div className="panel overflow-hidden">
            {/* Header with Date Navigation */}
            <div className="flex flex-col gap-3 border-b border-ink-100 bg-ink-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-forest-800" />
                  <h3 className="text-sm font-semibold tracking-tight text-ink-900 sm:text-base">
                    Daily Cow Collection (All Cows Together)
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-ink-500">
                  {format(parseISO(selectedDayDate), 'EEEE, dd MMMM yyyy')} · G1, G2, G3... all cows summary
                </p>
              </div>

              {/* Day Navigation Controls */}
              <div className="flex items-center gap-1.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={handlePrevDay}
                  className="inline-flex items-center justify-center rounded-lg border border-ink-200 bg-white p-1.5 text-ink-700 hover:bg-ink-100 transition"
                  title="Previous Day"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <input
                  type="date"
                  value={selectedDayDate}
                  onChange={e => { setSelectedDayDate(e.target.value); setEditingRecordKey(null); }}
                  className="rounded-lg border border-ink-200 bg-white px-2.5 py-1 text-xs font-semibold text-ink-800 outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                />

                <button
                  type="button"
                  onClick={handleNextDay}
                  className="inline-flex items-center justify-center rounded-lg border border-ink-200 bg-white p-1.5 text-ink-700 hover:bg-ink-100 transition"
                  title="Next Day"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedDayDate(localDate())}
                  className="rounded-lg border border-forest-600 bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-800 hover:bg-forest-100 transition"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Daily Summary Metric Cards */}
            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5">
              <div className="rounded-lg border border-ink-100 bg-ink-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-amber-700">
                  <Sparkles className="h-3.5 w-3.5" /> Daily Average per Cow
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">
                  {litres(dailyTotals.averagePerCow)}
                </p>
                <p className="mt-1 text-[11px] text-ink-500">Day total ÷ cows milked</p>
              </div>

              <div className="rounded-lg bg-forest-800 p-3.5 text-white shadow-xs">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-forest-200">
                  <Sparkles className="h-3.5 w-3.5 text-forest-300" /> Day Grand Total
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-white sm:text-2xl">
                  {litres(dailyTotals.dayTotal)}
                </p>
                <p className="mt-1 text-[11px] text-forest-200">Morning + Evening sum</p>
              </div>

              <div className="rounded-lg border border-ink-100 bg-ink-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
                  <Users className="h-3.5 w-3.5" /> Cows Milked
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">
                  {dailyTotals.milkedCowsCount} <span className="text-xs text-ink-400 font-normal">/ {dailyTotals.totalCowsCount}</span>
                </p>
                <p className="mt-1 text-[11px] text-ink-500">Active cows on this date</p>
              </div>
            </div>

            {/* Daily Collection Table */}
            <div className="overflow-x-auto">
              <table className="data-table min-w-[720px] text-xs">
                <thead>
                  <tr>
                    <th className="w-12 text-center">#</th>
                    <th>Cow / Group</th>
                    <th>Morning Milk (L)</th>
                    <th>Evening Milk (L)</th>
                    <th className="font-bold text-forest-800">Day Total (L)</th>
                    <th>Status</th>
                    <th className="text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyCowCollection.map((row, index) => {
                    return (
                      <tr key={row.cow.id} className="hover:bg-ink-50/70 transition">
                        <td className="text-center font-mono text-ink-400">{index + 1}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-forest-100/70 px-2 py-0.5 font-bold text-forest-900 font-mono text-xs">
                              {row.cow.name}
                            </span>
                          </div>
                        </td>

                        {/* Morning */}
                        <td>
                          {row.morningQty !== null ? (
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => handleQuickAddSession(row.cow, 'morning', row.morningQty)} className="font-mono text-sm font-semibold text-ink-900 hover:text-forest-700" title="Edit morning record">
                                {litres(row.morningQty)}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(row.cow.id, selectedDayDate, 'morning')}
                                className="text-ink-300 hover:text-red-600 transition"
                                title="Delete morning record"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickAddSession(row.cow, 'morning')}
                              className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 transition"
                            >
                              <Plus className="h-3 w-3" /> Add AM
                            </button>
                          )}
                        </td>

                        {/* Evening */}
                        <td>
                          {row.eveningQty !== null ? (
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => handleQuickAddSession(row.cow, 'evening', row.eveningQty)} className="font-mono text-sm font-semibold text-ink-900 hover:text-forest-700" title="Edit evening record">
                                {litres(row.eveningQty)}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(row.cow.id, selectedDayDate, 'evening')}
                                className="text-ink-300 hover:text-red-600 transition"
                                title="Delete evening record"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickAddSession(row.cow, 'evening')}
                              className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                            >
                              <Plus className="h-3 w-3" /> Add PM
                            </button>
                          )}
                        </td>

                        {/* Total for this cow */}
                        <td>
                          <span
                            className={`font-mono text-sm font-bold ${
                              row.totalQty > 0 ? 'text-forest-800' : 'text-ink-300'
                            }`}
                          >
                            {row.totalQty > 0 ? litres(row.totalQty) : '—'}
                          </span>
                        </td>

                        {/* Status */}
                        <td>
                          {row.status === 'full' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-forest-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest-800">
                              <CheckCircle2 className="h-3 w-3" /> Both Milked
                            </span>
                          )}
                          {row.status === 'morning_only' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              <Clock className="h-3 w-3" /> AM Only
                            </span>
                          )}
                          {row.status === 'evening_only' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                              <Clock className="h-3 w-3" /> PM Only
                            </span>
                          )}
                          {row.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-500">
                              Pending
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEntryCowId(row.cow.id);
                              setSelectedCow(row.cow.name);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-xs font-semibold text-forest-700 hover:text-forest-900 transition"
                          >
                            Enter Milk
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {dailyCowCollection.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-ink-400">
                        No cows yet. Use Add cow above to create the first one.
                      </td>
                    </tr>
                  )}
                </tbody>

                {/* Day Total Footer */}
                {dailyCowCollection.length > 0 && (
                  <tfoot className="border-t-2 border-ink-200 bg-ink-50/90 font-bold text-ink-900">
                    <tr>
                      <td colSpan={2} className="uppercase tracking-wider text-ink-700">
                        All Cows Day Total
                      </td>
                      <td className="font-mono text-sm text-amber-900">
                        {litres(dailyTotals.morningTotal)}
                      </td>
                      <td className="font-mono text-sm text-indigo-900">
                        {litres(dailyTotals.eveningTotal)}
                      </td>
                      <td className="font-mono text-base text-forest-800 font-extrabold">
                        {litres(dailyTotals.dayTotal)}
                      </td>
                      <td colSpan={2} className="text-right text-[11px] font-normal text-ink-500">
                        {dailyTotals.milkedCowsCount} of {dailyTotals.totalCowsCount} cows recorded
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: COW COLLECTION HISTORY & TOTALS (Month Report & Historical Data)   */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          {/* Controls & Lifetime Stats for Selected Cow */}
          <div className="panel p-5">
            <div className="flex flex-col gap-2 border-b border-ink-100 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                    Cow Lifetime Performance &amp; Revenue
                  </p>
                  <h3 className="text-base font-semibold tracking-tight text-ink-900">
                    {selectedCow} collection and revenue
                  </h3>
                </div>
                <div className="self-start sm:self-auto rounded-lg bg-ink-100 px-2.5 py-1 text-xs font-mono font-medium text-ink-700">
                  Milk Avg Rate: <strong className="text-forest-800">₹{overallAvgRate.toFixed(2)} / L</strong>
                </div>
              </div>
              <p className="text-xs text-ink-500">
                Totals for {selectedCow} use the average rate across every saved month (₹{overallAvgRate.toFixed(2)}/L).
              </p>
            </div>

            {/* Combined lifetime totals for every cow */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-900">
                  <Sparkles className="h-3.5 w-3.5" /> All Cows Daily Avg Milk
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">
                  {litres(allCowsLifetimeStats.dailyAverage)}<span className="text-xs font-normal text-ink-500">/day</span>
                </p>
                <p className="mt-1 text-[11px] text-amber-800">Average combined collection per day</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-900">
                  <Users className="h-3.5 w-3.5" /> All Cows Total Milk
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">{litres(allCowsLifetimeStats.totalMilk)}</p>
                <p className="mt-1 text-[11px] text-amber-800">Combined lifetime collection</p>
              </div>



              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-900">
                  <Coins className="h-3.5 w-3.5" /> All Cows Revenue
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">
                  ₹{allCowsLifetimeStats.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="mt-1 text-[11px] text-amber-800">Combined total @ ₹{overallAvgRate.toFixed(2)}/L</p>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-900">
                  <TrendingUp className="h-3.5 w-3.5" /> All Cows Daily Avg Revenue
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">
                  ₹{(allCowsLifetimeStats.dailyAverage * overallAvgRate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  <span className="text-xs font-normal text-ink-500">/day</span>
                </p>
                <p className="mt-1 text-[11px] text-amber-800">Estimated daily combined earning</p>
              </div>
            </div>

            {/* Quick Cow Filter Buttons */}
            <div className="mt-5 border-t border-ink-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-400">
                  Select Cow / Group
                </span>
                <span className="text-xs font-medium text-forest-800">
                  Currently Viewing: <strong>{selectedCow}</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cows.map(cow => {
                  const isSelected = selectedCow === cow.name;
                  return (
                    <button
                      key={cow.id}
                      type="button"
                      onClick={() => setSelectedCow(cow.name)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                        isSelected
                          ? 'bg-forest-800 text-white shadow-xs'
                          : 'border border-ink-200 bg-white text-ink-600 hover:bg-ink-50'
                      }`}
                    >
                      {cow.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected cow lifetime KPI cards */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-ink-100 bg-ink-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-700">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" /> {selectedCow} Daily Avg Milk
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">
                  {litres(cowLifetimeStats.avgDaily)}
                  <span className="text-xs font-normal text-ink-500">/day</span>
                </p>
                <p className="mt-1 text-[11px] text-ink-500">Average milk per milking day</p>
              </div>

              <div className="rounded-lg border border-ink-100 bg-ink-50/60 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800">
                  <Droplets className="h-3.5 w-3.5" /> {selectedCow} Total Milk
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-ink-900 sm:text-2xl">{litres(cowLifetimeStats.grandTotal)}</p>
                <p className="mt-1 text-[11px] text-ink-500 truncate">
                  {cowLifetimeStats.milkingDaysCount} days milking
                  {cowLifetimeStats.firstMilkingDate
                    ? ` · Since ${format(parseISO(cowLifetimeStats.firstMilkingDate), 'dd-MMM-yyyy')}`
                    : ''}
                </p>
              </div>

              <div className="rounded-lg bg-forest-800 p-3.5 text-white shadow-xs">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-200">
                  <Coins className="h-3.5 w-3.5 text-forest-300" /> {selectedCow} Revenue
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-white sm:text-2xl">
                  ₹{cowRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="mt-1 text-[11px] text-forest-200 truncate">
                  @ ₹{overallAvgRate.toFixed(2)}/L (Milk record avg rate)
                </p>
              </div>

              <div className="rounded-lg border border-forest-200 bg-forest-50/50 p-3.5">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800">
                  <TrendingUp className="h-3.5 w-3.5" /> Daily Avg Revenue
                </span>
                <p className="mt-2 break-words font-mono text-xl font-bold leading-tight text-forest-900 sm:text-2xl">
                  ₹{cowDailyRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  <span className="text-xs font-normal text-forest-700">/day</span>
                </p>
                <p className="mt-1 text-[11px] text-forest-700 truncate">
                  Est. daily earning @ ₹{overallAvgRate.toFixed(2)}/L
                </p>
              </div>
            </div>
          </div>

          {/* One selected cow's collection graph: lifetime by default, with any recorded month available. */}
          <div className="panel mx-auto w-full max-w-5xl p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-ink-900">Cow {selectedCow} Milk Collection Trend</h3>
                <p className="mt-1 text-xs text-ink-500">
                  {chartMonth === 'all' ? 'Every saved milking date from the first record to the latest.' : `Daily litres for ${format(parseISO(`${chartMonth}-01`), 'MMMM yyyy')}.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-600">
                  Cow
                  <select
                    value={selectedCow}
                    onChange={event => {
                      setSelectedCow(event.target.value);
                      setChartMonth('all');
                    }}
                    className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-800 focus:border-forest-600 focus:outline-none"
                    aria-label="Choose cow for collection graph"
                  >
                    {cows.map(cow => <option key={cow.id} value={cow.name}>{cow.name}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-600">
                  Graph period
                  <select
                    value={chartMonth}
                    onChange={event => setChartMonth(event.target.value)}
                    className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-800 focus:border-forest-600 focus:outline-none"
                    aria-label="Choose cow collection graph month"
                  >
                    <option value="all">All time</option>
                    {chartMonths.map(value => (
                      <option key={value} value={value}>{format(parseISO(`${value}-01`), 'MMMM yyyy')}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-600">
                  Graph type
                  <select
                    value={chartType}
                    onChange={event => setChartType(event.target.value as 'line' | 'bar')}
                    className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-800 focus:border-forest-600 focus:outline-none"
                    aria-label="Choose cow collection graph type"
                  >
                    <option value="line">Line graph</option>
                    <option value="bar">Bar graph</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-forest-100 bg-forest-50 px-4 py-3">
                <p className="text-xs font-semibold text-forest-700">Highest daily collection</p>
                <p className="mt-1 text-lg font-bold text-forest-900">
                  {cowMilkExtremes.highest ? `${cowMilkExtremes.highest.milk.toFixed(1)} L` : '—'}
                </p>
                <p className="text-xs text-forest-700">
                  {cowMilkExtremes.highest ? format(parseISO(cowMilkExtremes.highest.date), 'dd MMM yyyy') : 'No records'}
                </p>
              </div>
              <div className="rounded-lg border border-amber-100 bg-amber-50 px-4 py-3">
                <p className="text-xs font-semibold text-amber-700">Lowest daily collection</p>
                <p className="mt-1 text-lg font-bold text-amber-900">
                  {cowMilkExtremes.lowest ? `${cowMilkExtremes.lowest.milk.toFixed(1)} L` : '—'}
                </p>
                <p className="text-xs text-amber-700">
                  {cowMilkExtremes.lowest ? format(parseISO(cowMilkExtremes.lowest.date), 'dd MMM yyyy') : 'No records'}
                </p>
              </div>
              <div className="rounded-lg border border-sky-100 bg-sky-50 px-4 py-3">
                <p className="text-xs font-semibold text-sky-700">Average daily collection</p>
                <p className="mt-1 text-lg font-bold text-sky-900">
                  {cowMilkExtremes.average !== null ? `${cowMilkExtremes.average.toFixed(1)} L` : '—'}
                </p>
                <p className="text-xs text-sky-700">Across {cowMilkChart.length} milking day{cowMilkChart.length === 1 ? '' : 's'}</p>
              </div>
            </div>

            {cowMilkChart.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-ink-200 text-center text-sm text-ink-400">
                No cow collection records for this graph period.
              </div>
            ) : (
              <div className="mx-auto h-[260px] w-full max-w-2xl">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'bar' ? (
                    <BarChart data={cowMilkChart} margin={{ top: 10, right: 18, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      tickFormatter={value => format(parseISO(String(value)), 'dd MMM yy')}
                      interval="preserveStartEnd"
                      minTickGap={28}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} width={48} />
                    <Tooltip
                      labelFormatter={value => format(parseISO(String(value)), 'dd MMM yyyy')}
                      formatter={(value, name) => [`${Number(value).toFixed(1)} L`, String(name)]}
                    />
                      <Bar dataKey="milk" name={`Cow ${selectedCow}`} fill="#15803d" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : (
                    <LineChart data={cowMilkChart} margin={{ top: 10, right: 18, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        tickFormatter={value => format(parseISO(String(value)), 'dd MMM yy')}
                        interval="preserveStartEnd"
                        minTickGap={28}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b' }} width={48} />
                      <Tooltip
                        labelFormatter={value => format(parseISO(String(value)), 'dd MMM yyyy')}
                        formatter={(value, name) => [`${Number(value).toFixed(1)} L`, String(name)]}
                      />
                      <Line
                        type="monotone"
                        dataKey="milk"
                        name={`Cow ${selectedCow}`}
                        stroke="#15803d"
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

          {/* Date-wise Detailed History Table (Month-wise) */}
          <div className="panel overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-ink-100 bg-ink-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h4 className="text-sm font-semibold tracking-tight text-ink-900 sm:text-base">
                  Day-by-Day Collection History (All Cows)
                </h4>
                <p className="mt-0.5 text-xs text-ink-500">
                  Group-wise daily totals (G1, G2, G3…) and the combined total for {format(parseISO(`${month}-01`), 'MMMM yyyy')}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs font-semibold text-ink-600">Select Month:</span>
                <div className="relative">
                  <CalendarRange className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-400" />
                  <input
                    type="month"
                    value={month}
                    onChange={e => setMonth(e.target.value)}
                    aria-label="Filter cow records by month"
                    className="rounded-lg border border-ink-200 bg-white py-1.5 pl-8 pr-3 text-xs font-semibold text-ink-800 outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                  />
                </div>
              </div>
            </div>

            {/* Table with a column for every group (scrolls sideways on small screens) */}
            <div className="overflow-x-auto">
              <table className="data-table min-w-[860px] text-xs">
                <thead>
                  <tr>
                    <th className="whitespace-nowrap">Date</th>
                    {cows.map(cow => (
                      <th key={cow.id} className="whitespace-nowrap text-center">{cow.name} Total</th>
                    ))}
                    <th className="whitespace-nowrap text-center font-bold text-forest-800">All Cows Total</th>
                  </tr>
                </thead>
                <tbody>
                  {historyRows.map(day => (
                    <tr key={day.date} className="hover:bg-ink-50/60 transition">
                      <td className="whitespace-nowrap font-medium text-ink-800">
                        {format(parseISO(day.date), 'dd-MMM-yyyy (EEE)')}
                      </td>
                      {cows.map(cow => (
                        <td key={cow.id} className="text-center font-mono">{litres(day.groupTotals[cow.name])}</td>
                      ))}
                      <td className="text-center font-mono font-bold text-forest-800">
                        {litres(day.dayTotal)}
                      </td>
                    </tr>
                  ))}
                  {historyRows.length === 0 && (
                    <tr>
                      <td colSpan={cows.length + 2} className="px-4 py-10 text-center text-ink-400">
                        No collection records for this month.
                      </td>
                    </tr>
                  )}
                </tbody>
                {historyRows.length > 0 && (
                  <tfoot className="border-t-2 border-ink-200 bg-ink-50/90 font-bold text-ink-900">
                    <tr>
                      <td className="whitespace-nowrap">Month Total</td>
                      {cows.map(cow => (
                        <td key={cow.id} className="text-center font-mono">{litres(monthTotals.groupTotals[cow.name])}</td>
                      ))}
                      <td className="text-center font-mono font-extrabold text-forest-900">{litres(monthTotals.dayTotal)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
