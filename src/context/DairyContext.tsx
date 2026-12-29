import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { MilkEntry, MilkEntryInput, DailyRecord, TenDayPeriod, RateSettings } from '../types/dairy';
import {
  fetchMilkEntries,
  saveMilkEntry,
  deleteMilkEntry,
  fetchRateSettings,
  fetchRateCharts,
  saveRateSettings,
  isSupabaseConfigured,
  syncLocalToSupabase,
  fetchCowCollection,
  createCowProfile,
  deleteCowProfile,
  CowProfileRecord,
  CowMilkRecord as ApiCowMilkRecord,
} from '../lib/supabase';
import {
  groupEntriesByDate,
  calculateTenDayPeriods,
  calculateRollingTenDays,
  DEFAULT_RATE_SETTINGS
} from '../lib/calculations';
import { format } from 'date-fns';
import { generateSampleMilkEntries } from '../lib/mockData';

export interface CowProfile extends CowProfileRecord {}

export interface CowMilkRecord extends Omit<ApiCowMilkRecord, 'cow_id'> {
  id: string;
  cowId: string;
}

interface DairyContextType {
  entries: MilkEntry[];
  dailyRecords: DailyRecord[];
  tenDayPeriods: TenDayPeriod[];
  rollingTenDays: TenDayPeriod | null;
  rateSettings: RateSettings;
  isLoading: boolean;
  isSupabaseConnected: boolean;
  supabaseError: string | null;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  addOrUpdateEntry: (input: MilkEntryInput) => Promise<boolean>;
  removeEntry: (id: string) => Promise<boolean>;
  updateSettings: (settings: RateSettings) => Promise<boolean>;
  refreshData: () => Promise<void>;
  syncDataToSupabase: () => Promise<{ success: boolean; count: number; message?: string }>;
  selectedDayRecord: DailyRecord | undefined;
  // Registered cows & cow milk records (shared across Production, Settings, Cattle, Expenses)
  cows: CowProfile[];
  cowMilkRecords: CowMilkRecord[];
  setCowMilkRecords: React.Dispatch<React.SetStateAction<CowMilkRecord[]>>;
  isCowsLoading: boolean;
  cowsError: string | null;
  refreshCows: () => Promise<void>;
  addCow: (name: string) => Promise<{ cow?: CowProfile; error?: string }>;
  deleteCow: (cowId: string) => Promise<{ success: boolean; error?: string }>;
}

const DairyContext = createContext<DairyContextType | undefined>(undefined);

export const DairyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [entries, setEntries] = useState<MilkEntry[]>([]);
  const [rateSettings, setRateSettings] = useState<RateSettings>(DEFAULT_RATE_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [supabaseError, setSupabaseError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));

  // Shared cows state
  const [cows, setCows] = useState<CowProfile[]>([]);
  const [cowMilkRecords, setCowMilkRecords] = useState<CowMilkRecord[]>([]);
  const [isCowsLoading, setIsCowsLoading] = useState<boolean>(true);
  const [cowsError, setCowsError] = useState<string | null>(null);

  const refreshCows = useCallback(async () => {
    setIsCowsLoading(true);
    setCowsError(null);
    const result = await fetchCowCollection();
    if (result.error) {
      setCowsError(result.error);
      setCows([]);
      setCowMilkRecords([]);
      setIsCowsLoading(false);
      return;
    }
    setCows(result.cows);
    setCowMilkRecords(
      result.records.map((record) => ({
        id: record.id,
        cowId: record.cow_id,
        date: record.date,
        session: record.session,
        quantity: record.quantity,
      }))
    );
    setIsCowsLoading(false);
  }, []);

  const refreshData = useCallback(async () => {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === '1') {
      setEntries(generateSampleMilkEntries());
      setIsLoading(false);
      setIsCowsLoading(false);
      return;
    }
    setIsLoading(true);
    setSupabaseError(null);

    const configured = isSupabaseConfigured();
    setIsSupabaseConnected(configured);

    try {
      if (configured && navigator.onLine) {
        await syncLocalToSupabase();
      }
      const [entriesRes, settingsRes] = await Promise.all([
        fetchMilkEntries(),
        fetchRateSettings(),
        fetchRateCharts(),
        refreshCows(),
      ]);

      setEntries(entriesRes.data);
      setRateSettings(settingsRes);

      if (entriesRes.error) {
        setSupabaseError(entriesRes.error);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setSupabaseError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [refreshCows]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    const syncWhenOnline = async () => {
      if (!isSupabaseConfigured()) return;
      const result = await syncLocalToSupabase();
      if (!result.error && result.syncedCount > 0) await refreshData();
    };
    window.addEventListener('online', syncWhenOnline);
    return () => window.removeEventListener('online', syncWhenOnline);
  }, [refreshData]);

  // Group entries by date
  const dailyRecords = useMemo(() => {
    return groupEntriesByDate(entries);
  }, [entries]);

  // Calculate 10-day cycles
  const tenDayPeriods = useMemo(() => {
    return calculateTenDayPeriods(dailyRecords);
  }, [dailyRecords]);

  // Calculate rolling 10-day period
  const rollingTenDays = useMemo(() => {
    return calculateRollingTenDays(dailyRecords);
  }, [dailyRecords]);

  // Selected date record
  const selectedDayRecord = useMemo(() => {
    return dailyRecords.find(r => r.date === selectedDate);
  }, [dailyRecords, selectedDate]);

  const addOrUpdateEntry = async (input: MilkEntryInput): Promise<boolean> => {
    const result = await saveMilkEntry(input, rateSettings);
    if (result.success && result.entry) {
      setEntries(prev => {
        if (input.id) {
          return prev.map(e => (e.id === input.id ? result.entry! : e));
        }
        return [result.entry!, ...prev];
      });
      return true;
    }
    return false;
  };

  const removeEntry = async (id: string): Promise<boolean> => {
    const result = await deleteMilkEntry(id);
    if (result.success) {
      setEntries(prev => prev.filter(e => e.id !== id));
      return true;
    }
    return false;
  };

  const updateSettings = async (settings: RateSettings): Promise<boolean> => {
    const result = await saveRateSettings(settings);
    if (result.success) {
      setRateSettings(settings);
      return true;
    }
    return false;
  };

  const addCow = useCallback(async (name: string): Promise<{ cow?: CowProfile; error?: string }> => {
    const trimmed = name.trim();
    if (!trimmed) return { error: 'Enter a cow name or tag.' };
    if (cows.some(c => c.name.toLowerCase() === trimmed.toLowerCase())) {
      return { error: 'DUPLICATE_COW' };
    }
    const result = await createCowProfile(trimmed);
    if (result.error || !result.cow) {
      return { error: result.error || 'Could not save cow.' };
    }
    const added = result.cow;
    setCows(prev => prev.some(c => c.id === added.id) ? prev : [...prev, added].sort((a, b) => a.name.localeCompare(b.name)));
    return { cow: added };
  }, [cows]);

  const deleteCow = useCallback(async (cowId: string): Promise<{ success: boolean; error?: string }> => {
    const result = await deleteCowProfile(cowId);
    if (!result.success) return result;
    setCows(prev => prev.filter(c => c.id !== cowId));
    setCowMilkRecords(prev => prev.filter(r => r.cowId !== cowId));
    return { success: true };
  }, []);

  const syncDataToSupabase = async () => {
    const result = await syncLocalToSupabase();
    if (result.error) {
      return { success: false, count: 0, message: result.error };
    }
    await refreshData();
    return { success: true, count: result.syncedCount };
  };

  return (
    <DairyContext.Provider
      value={{
        entries,
        dailyRecords,
        tenDayPeriods,
        rollingTenDays,
        rateSettings,
        isLoading,
        isSupabaseConnected,
        supabaseError,
        selectedDate,
        setSelectedDate,
        addOrUpdateEntry,
        removeEntry,
        updateSettings,
        refreshData,
        syncDataToSupabase,
        selectedDayRecord,
        cows,
        cowMilkRecords,
        setCowMilkRecords,
        isCowsLoading,
        cowsError,
        refreshCows,
        addCow,
        deleteCow,
      }}
    >
      {children}
    </DairyContext.Provider>
  );
};

export function useDairy() {
  const context = useContext(DairyContext);
  if (!context) {
    throw new Error('useDairy must be used within a DairyProvider');
  }
  return context;
}
