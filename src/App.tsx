import React, { useEffect, useMemo, useState } from 'react';
import { format, getDaysInMonth, parseISO } from 'date-fns';
import { DairyProvider, useDairy } from './context/DairyContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { Header } from './components/Header';
import { StatCard } from './components/StatCard';
import { DailyEntrySection } from './components/DailyEntrySection';
import { DailySummaryCard } from './components/DailySummaryCard';
import { TenDayPeriodCard } from './components/TenDayPeriodCard';
import { OverviewTenDayGroups } from './components/OverviewTenDayGroups';
import { RecordsTable } from './components/RecordsTable';
import { MetricChartSheet, type ChartMetric } from './components/MetricChartSheet';
import { PrintableBillModal } from './components/PrintableBillModal';
import { RateSettingsModal } from './components/RateSettingsModal';
import { SettingsPage } from './components/SettingsPage';
import { FarmOperationsPage } from './components/FarmOperationsPage';
import { ReportPage } from './components/ReportPage';
import { RateChartViewerModal } from './components/RateChartViewerModal';
import { LoginPage } from './components/LoginPage';
import { LanguageSelectionModal } from './components/LanguageSelectionModal';
import { CowGroupRecords } from './components/CowGroupRecords';
import { MonthlySummaryTable } from './components/MonthlySummaryTable';
import { ExpensesManager } from './components/ExpensesManager';
import { CalfManager } from './components/CalfManager';
import { TenDayPeriod, DairyFarmMembership } from './types/dairy';
import { createMyDairyFarm, fetchMyFarmMembership, getSupabaseClient } from './lib/supabase';
import { buildPeriodObject } from './lib/calculations';
import {
  Droplets,
  Coins,
  Gauge,
  CalendarDays,
  Wallet,
  BarChart3,
  ClipboardList,
  CalendarRange,
  Home,
  Settings2,
  FileText,
  Users,
  Receipt,
  Baby,
  MoreHorizontal,
  Package,
} from 'lucide-react';

interface RecordsBillingPageProps {
  onOpenBillForPeriod: (period: TenDayPeriod) => void;
  onSelectDateForEdit: (date: string) => void;
}

const RecordsBillingPage: React.FC<RecordsBillingPageProps> = ({
  onOpenBillForPeriod,
  onSelectDateForEdit,
}) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'ten-day' | 'records' | 'monthly'>('ten-day');

  const tabs = [
    { id: 'ten-day' as const, label: t('tabTenDayBill'), icon: CalendarDays },
    { id: 'records' as const, label: t('tabDailyRecords'), icon: ClipboardList },
    { id: 'monthly' as const, label: t('tabMonthlyTotal'), icon: CalendarRange },
  ];

  return (
    <div className="space-y-5">
      <div className="flex gap-1 rounded-xl bg-ink-100 p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
              tab === id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'ten-day' && (
        <TenDayPeriodCard onOpenBillForPeriod={onOpenBillForPeriod} />
      )}
      {tab === 'records' && (
        <RecordsTable onSelectDateForEdit={onSelectDateForEdit} />
      )}
      {tab === 'monthly' && <MonthlySummaryTable />}
    </div>
  );
};

interface OverviewPageProps {
  onOpenBillForPeriod?: (period: TenDayPeriod) => void;
  onOpenChart: (metric: ChartMetric) => void;
  onNavigate: (section: string) => void;
  isAdmin: boolean;
}

const SECTION_PATHS: Record<string, string> = {
  overview: '/',
  'daily-entry': '/daily-collection',
  'cow-groups': '/cow-groups',
  calves: '/calves',
  'cow-health': '/cow-health',
  records: '/records',
  expenses: '/expenses',
  inventory: '/inventory',
  settings: '/settings',
  report: '/report',
};

const SECTION_PERMISSIONS: Record<string, string> = {
  overview: 'reports',
  'daily-entry': 'milk_collection',
  'cow-groups': 'production',
  calves: 'cattle',
  'cow-health': 'cattle',
  records: 'reports',
  expenses: 'expenses',
  inventory: 'inventory',
  report: 'reports',
};

const FarmSetupPage: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const { t } = useLanguage();
  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmPhone, setFarmPhone] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getSupabaseClient()?.auth.getUser().then(({ data }) => {
      const metadata = data.user?.user_metadata ?? {};
      setFarmName(current => current || String(metadata.farm_name ?? ''));
      setFarmLocation(current => current || String(metadata.farm_location ?? ''));
      setFarmPhone(current => current || String(metadata.farm_phone ?? ''));
    });
  }, []);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    const result = await createMyDairyFarm(farmName, farmLocation, farmPhone);
    setIsSaving(false);
    if (result.error) setError(result.error);
    else onCreated();
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-orange-50 via-white to-amber-50 p-4">
      <form onSubmit={handleCreate} className="w-full max-w-lg rounded-3xl border border-ink-200 bg-white p-7 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-pooja-700">{t('farmSetupEyebrow')}</p>
        <h1 className="mt-2 text-2xl font-bold text-ink-900">{t('farmSetupTitle')}</h1>
        <p className="mt-2 text-sm text-ink-500">{t('farmSetupSubtitle')}</p>
        <label className="mt-6 block text-sm font-medium text-ink-700">
          {t('farmNameLabel')}
          <input
            required
            minLength={2}
            value={farmName}
            onChange={event => setFarmName(event.target.value)}
            placeholder={t('farmNamePlaceholder')}
            className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 outline-none focus:border-pooja-500"
          />
        </label>
        <label className="mt-4 block text-sm font-medium text-ink-700">
          {t('locationLabel')}
          <input
            required
            value={farmLocation}
            onChange={event => setFarmLocation(event.target.value)}
            placeholder={t('locationPlaceholder')}
            className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 outline-none focus:border-pooja-500"
          />
        </label>
        <label className="mt-4 block text-sm font-medium text-ink-700">
          {t('farmPhoneLabel')}
          <input
            required
            type="tel"
            value={farmPhone}
            onChange={event => setFarmPhone(event.target.value)}
            placeholder={t('farmPhonePlaceholder')}
            className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 outline-none focus:border-pooja-500"
          />
        </label>
        {error && <p className="mt-3 text-sm text-rose-700" role="alert">{error}</p>}
        <button disabled={isSaving} className="btn-primary mt-6 w-full rounded-xl py-3">
          {isSaving ? t('creatingFarm') : t('createFarmAction')}
        </button>
      </form>
    </main>
  );
};

function getSectionFromPath(pathname: string): string {
  if (pathname === '/overview') return 'overview';
  return Object.entries(SECTION_PATHS).find(([, path]) => path === pathname)?.[0] ?? 'overview';
}

const OverviewPage: React.FC<OverviewPageProps> = ({ onOpenBillForPeriod, onOpenChart, onNavigate, isAdmin }) => {
  const { dailyRecords, selectedDate, setSelectedDate } = useDairy();
  const { t } = useLanguage();

  const lifetimeRevenue = useMemo(() => {
    const total = dailyRecords.reduce((sum, record) => sum + (record.totalAmount ?? 0), 0);
    const firstRecordDate = dailyRecords.reduce<string | null>(
      (earliest, record) => earliest === null || record.date < earliest ? record.date : earliest,
      null
    );
    return { total, firstRecordDate };
  }, [dailyRecords]);

  const { monthKey, monthStart, daysInMonth, monthLabel, monthShort, todayCycle } = useMemo(() => {
    let baseDate = new Date();
    if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      const [y, m, d] = selectedDate.split('-').map(Number);
      baseDate = new Date(y, m - 1, d);
    }
    const mKey = format(baseDate, 'yyyy-MM');
    const mStart = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
    const dInMonth = getDaysInMonth(mStart);
    const mLabel = format(baseDate, 'MMMM yyyy');
    const mShort = format(baseDate, 'MMM');
    const day = baseDate.getDate();
    const cycle: 1 | 2 | 3 = day <= 10 ? 1 : day <= 20 ? 2 : 3;

    return { monthKey: mKey, monthStart: mStart, daysInMonth: dInMonth, monthLabel: mLabel, monthShort: mShort, todayCycle: cycle };
  }, [selectedDate]);

  const [selectedCycle, setSelectedCycle] = useState<1 | 2 | 3>(todayCycle);

  useEffect(() => {
    setSelectedCycle(todayCycle);
  }, [todayCycle, monthKey]);

  const handleMonthChange = (nextMonthKey: string) => {
    if (!/^\d{4}-\d{2}$/.test(nextMonthKey)) return;
    const [y, m] = nextMonthKey.split('-').map(Number);
    const maxDay = getDaysInMonth(new Date(y, m - 1, 1));
    const currentDay = Number(selectedDate?.split('-')[2]) || 1;
    const day = Math.min(Math.max(currentDay, 1), maxDay);
    setSelectedDate(`${nextMonthKey}-${String(day).padStart(2, '0')}`);
  };

  const currentMonthPeriods = useMemo(() => {
    const monthRecords = dailyRecords.filter(record => record.date.startsWith(monthKey));

    return ([1, 2, 3] as const).map((cycle): TenDayPeriod => {
      const startDay = cycle === 1 ? 1 : cycle === 2 ? 11 : 21;
      const endDay = cycle === 1 ? 10 : cycle === 2 ? 20 : daysInMonth;
      const startDate = `${monthKey}-${String(startDay).padStart(2, '0')}`;
      const endDate = `${monthKey}-${String(endDay).padStart(2, '0')}`;
      const records = monthRecords.filter(record => record.date >= startDate && record.date <= endDate);
      const range = cycle === 1 ? '01 - 10' : cycle === 2 ? '11 - 20' : `21 - ${daysInMonth}`;

      return buildPeriodObject(
        `${monthKey}-c${cycle}`,
        `${range} ${format(monthStart, 'MMM yyyy')}`,
        cycle,
        startDate,
        endDate,
        records
      );
    });
  }, [dailyRecords, monthKey, monthStart, daysInMonth]);

  const monthSummary = useMemo(() => {
    return currentMonthPeriods.reduce(
      (sum, period) => ({
        litres: sum.litres + period.totalQuantity,
        amount: sum.amount + period.totalAmount,
        days: sum.days + period.daysWithEntries,
      }),
      { litres: 0, amount: 0, days: 0 }
    );
  }, [currentMonthPeriods]);

  const recordDays = dailyRecords.length;
  const averagePerDay = recordDays ? lifetimeRevenue.total / recordDays : 0;
  const monthRate = monthSummary.litres ? monthSummary.amount / monthSummary.litres : 0;

  const shortcuts = [
    { id: 'daily-entry', label: t('milkEntryShortcut'), icon: Droplets },
    { id: 'cow-groups', label: t('cowMilkShortcut'), icon: Users },
    ...(isAdmin ? [{ id: 'records', label: t('billsShortcut'), icon: BarChart3 }] : []),
  ];

  return (
    <div className="space-y-5">
      <DailySummaryCard onOpenChart={onOpenChart} />

      <nav className={`grid gap-2.5 ${shortcuts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} aria-label={t('quickActions')}>
        {shortcuts.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-ink-200/60 bg-white text-xs font-semibold text-ink-800 shadow-panel transition hover:border-pooja-200 hover:bg-pooja-50/40 active:bg-pooja-50"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-pooja-50 text-pooja-700">
              <Icon className="h-4 w-4" />
            </span>
            {label}
          </button>
        ))}
      </nav>

      <section className="space-y-3" aria-labelledby="month-heading">
        <h3 id="month-heading" className="text-base font-semibold text-ink-900">{monthLabel}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard
            title={t('monthMilk')}
            value={monthSummary.litres.toLocaleString('en-IN')}
            unit={t('litres')}
            subtitle={t('daysRecorded', { count: monthSummary.days })}
            icon={<Droplets className="h-4 w-4" />}
            tone="blue"
            onClick={() => onOpenChart('milk')}
          />
          <StatCard
            title={t('monthMoney')}
            value={`₹${monthSummary.amount.toLocaleString('en-IN')}`}
            subtitle={t('allThreeCycles')}
            icon={<Coins className="h-4 w-4" />}
            tone="orange"
            onClick={() => onOpenChart('money')}
          />
          <StatCard
            title={t('averagePrice')}
            value={monthRate ? `₹${monthRate.toFixed(2)}` : '₹0.00'}
            subtitle={t('rupeesPerLitre')}
            icon={<Gauge className="h-4 w-4" />}
            tone="green"
            onClick={() => onOpenChart('rate')}
          />
          <StatCard
            title={t('thisCycle')}
            value={todayCycle === 1 ? '1–10' : todayCycle === 2 ? '11–20' : `21–${daysInMonth}`}
            subtitle={t('cycleOfThree', { month: monthShort, cycle: todayCycle })}
            icon={<CalendarDays className="h-4 w-4" />}
            tone="amber"
          />
        </div>
        <OverviewTenDayGroups
          periods={currentMonthPeriods}
          selectedCycle={selectedCycle}
          onSelectCycle={setSelectedCycle}
          daysInMonth={daysInMonth}
          monthKey={monthKey}
          monthShort={monthShort}
          activeCycle={todayCycle}
          onOpenBillForPeriod={onOpenBillForPeriod}
          onMonthChange={handleMonthChange}
        />
      </section>

      <section className="space-y-3" aria-labelledby="all-records-heading">
        <h3 id="all-records-heading" className="text-base font-semibold text-ink-900">
          {lifetimeRevenue.firstRecordDate
            ? t('sinceDate', { date: format(parseISO(lifetimeRevenue.firstRecordDate), 'd MMM yyyy') })
            : t('allRecords')}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard
            title={t('totalEarned')}
            value={`₹${lifetimeRevenue.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            subtitle={t('everySavedDay')}
            icon={<Wallet className="h-4 w-4" />}
            tone="orange"
            onClick={() => onOpenChart('money')}
          />
          <StatCard
            title={t('daysCol')}
            value={recordDays}
            subtitle={t('daysWithMilk')}
            icon={<CalendarDays className="h-4 w-4" />}
            tone="amber"
          />
          <StatCard
            title={t('averagePerDay')}
            value={`₹${averagePerDay.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            subtitle={t('moneyAcrossDays')}
            icon={<Coins className="h-4 w-4" />}
            tone="green"
            onClick={() => onOpenChart('money')}
          />
        </div>
      </section>
    </div>
  );
};

const DashboardContent: React.FC = () => {
  const { setSelectedDate, tenDayPeriods, refreshData } = useDairy();
  const { t, needsLanguageSelection, syncLanguageForUser, clearUserLanguageSession } = useLanguage();

  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showChartModal, setShowChartModal] = useState<boolean>(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [farmReady, setFarmReady] = useState(false);
  const [farmLoadError, setFarmLoadError] = useState('');
  const [farmMembership, setFarmMembership] = useState<DairyFarmMembership | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authVersion, setAuthVersion] = useState(0);
  const [billPeriod, setBillPeriod] = useState<TenDayPeriod | null>(null);
  const [chartMetric, setChartMetric] = useState<ChartMetric | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [activeSection, setActiveSection] = useState(() => getSectionFromPath(window.location.pathname));
  const [showCattleHub, setShowCattleHub] = useState(() => getSectionFromPath(window.location.pathname) === 'calves');

  const previewDashboard = import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === '1';
  const isAdmin = farmMembership?.role === 'admin' || previewDashboard;

  // Settings is accessible to ALL authenticated users (Language, Profile, Account).
  // Admin-only sections inside SettingsPage remain strictly gated by `isAdmin`.
  const canAccessSection = (section: string) =>
    section === 'settings' ||
    isAdmin ||
    Boolean(
      SECTION_PERMISSIONS[section] &&
        farmMembership?.permissions[SECTION_PERMISSIONS[section] as keyof DairyFarmMembership['permissions']]
    );

  useEffect(() => {
    const syncSectionFromPath = () => {
      const section = getSectionFromPath(window.location.pathname);
      setActiveSection(section);
      setShowCattleHub(section === 'calves');
    };
    window.addEventListener('popstate', syncSectionFromPath);
    return () => window.removeEventListener('popstate', syncSectionFromPath);
  }, []);

  useEffect(() => {
    let active = true;
    if (!authReady || !authEmail) {
      setFarmMembership(null);
      setFarmLoadError('');
      setFarmReady(!authEmail);
      return () => { active = false; };
    }
    setFarmReady(false);
    fetchMyFarmMembership().then(result => {
      if (!active) return;
      setFarmMembership(result.membership);
      setFarmLoadError(result.error ?? '');
      setFarmReady(true);
      if (result.membership?.is_active) void refreshData();
    }).catch(error => {
      if (!active) return;
      setFarmMembership(null);
      setFarmLoadError(error instanceof Error ? error.message : String(error));
      setFarmReady(true);
    });
    return () => { active = false; };
  }, [authReady, authEmail, authVersion, refreshData]);

  const navigateToSection = (section: string) => {
    if (!canAccessSection(section)) {
      section = ['daily-entry', 'cow-groups', 'calves', 'records', 'expenses', 'inventory', 'report', 'overview', 'settings'].find(canAccessSection) ?? 'settings';
    }
    const path = SECTION_PATHS[section];
    if (!path) return;
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    setShowCattleHub(section === 'calves');
    setActiveSection(section);
  };

  useEffect(() => {
    if (!authReady || !farmReady || !authEmail || !farmMembership || canAccessSection(activeSection)) return;
    const firstAllowed = ['daily-entry', 'cow-groups', 'calves', 'records', 'expenses', 'inventory', 'report', 'overview', 'settings'].find(canAccessSection) ?? 'settings';
    window.history.replaceState({}, '', SECTION_PATHS[firstAllowed]);
    setActiveSection(firstAllowed);
  }, [authReady, farmReady, authEmail, farmMembership, activeSection, isAdmin]);

  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();
    if (!client) {
      setAuthEmail(null);
      setAuthReady(true);
      return;
    }

    setAuthReady(false);
    client.auth.getSession().then(({ data }) => {
      if (active) {
        const user = data.session?.user;
        setAuthEmail(user?.email ?? null);
        if (user) {
          syncLanguageForUser(user);
        }
        setAuthReady(true);
      }
    }).catch(() => {
      if (active) setAuthReady(true);
    });

    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (active) {
        const user = session?.user;
        setAuthEmail(user?.email ?? null);
        if (event === 'SIGNED_IN' && user) {
          syncLanguageForUser(user);
        } else if (event === 'SIGNED_OUT') {
          clearUserLanguageSession();
        }
        if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [authVersion, syncLanguageForUser, clearUserLanguageSession]);

  const handleLoginSuccess = (user?: { id?: string; user_metadata?: Record<string, unknown> } | null) => {
    if (user) {
      syncLanguageForUser(user, { forcePromptIfUnset: true });
    }
    setAuthVersion(version => version + 1);
  };

  const handleLogout = async () => {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
    clearUserLanguageSession();
    setAuthEmail(null);
  };

  if (isPasswordRecovery) {
    return (
      <LoginPage
        onLogin={handleLoginSuccess}
        isRecoveryMode
        onPasswordUpdated={() => setIsPasswordRecovery(false)}
      />
    );
  }

  if (!authReady || (Boolean(authEmail) && !farmReady)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-sm font-medium text-ink-500">
        {t('loading')}
      </div>
    );
  }

  if (!authEmail && !previewDashboard) {
    return (
      <LoginPage
        onLogin={handleLoginSuccess}
      />
    );
  }

  // Immediately after successful login, show Language Selection Modal if not saved yet
  if (authEmail && needsLanguageSelection && !previewDashboard) {
    return <LanguageSelectionModal />;
  }

  if (authEmail && farmMembership && !farmMembership.is_active && !previewDashboard) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper p-4">
        <section className="max-w-lg rounded-2xl border border-rose-200 bg-white p-6 shadow-panel">
          <h1 className="text-lg font-semibold text-ink-900">{t('farmDeactivatedTitle')}</h1>
          <p className="mt-2 text-sm text-ink-600">{t('farmDeactivatedDesc', { farm: farmMembership.farm_name })}</p>
          <button type="button" onClick={handleLogout} className="mt-5 rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold text-ink-700">
            {t('logout')}
          </button>
        </section>
      </main>
    );
  }

  if (farmMembership?.role === 'staff' && !Object.values(farmMembership.permissions).some(Boolean)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper p-4">
        <section className="max-w-lg rounded-2xl border border-ink-200 bg-white p-6 shadow-panel">
          <h1 className="text-lg font-semibold text-ink-900">{t('noAccessTitle')}</h1>
          <p className="mt-2 text-sm text-ink-600">{t('noAccessDesc', { farm: farmMembership.farm_name })}</p>
          <button type="button" onClick={handleLogout} className="mt-5 rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold text-ink-700">
            {t('logout')}
          </button>
        </section>
      </main>
    );
  }

  if (authEmail && !farmMembership && !previewDashboard) {
    if (farmLoadError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-paper p-4">
          <section className="max-w-lg rounded-2xl border border-rose-200 bg-white p-6 shadow-panel">
            <h1 className="text-lg font-semibold text-ink-900">{t('farmLoadErrorTitle')}</h1>
            <p className="mt-2 text-sm text-ink-600">{farmLoadError}</p>
            <p className="mt-3 text-xs text-ink-500">{t('farmLoadErrorHint')}</p>
          </section>
        </main>
      );
    }
    return <FarmSetupPage onCreated={() => setAuthVersion(version => version + 1)} />;
  }

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentCycle = now.getDate() <= 10 ? 1 : now.getDate() <= 20 ? 2 : 3;
  const currentBillingPeriod = tenDayPeriods.find(
    period => period.startDate.startsWith(currentMonthKey) && period.cycleNumber === currentCycle
  );

  const handleOpenBillForPeriod = (period: TenDayPeriod) => setBillPeriod(period);
  const handleOpenDefaultBill = () => {
    if (currentBillingPeriod) setBillPeriod(currentBillingPeriod);
  };

  const currentSection = canAccessSection(activeSection) ? activeSection : 'overview';

  const tabAccent: Record<string, string> = {
    overview: 'text-pooja-600',
    'daily-entry': 'text-dairy-600',
    'cow-groups': 'text-pooja-600',
    calves: 'text-amber-600',
    'cow-health': 'text-rose-600',
    records: 'text-pooja-600',
    settings: 'text-pooja-600',
  };
  const tabIconBg: Record<string, string> = {
    overview: 'bg-pooja-50',
    'daily-entry': 'bg-dairy-50',
    'cow-groups': 'bg-pooja-50',
    calves: 'bg-amber-50',
    'cow-health': 'bg-rose-50',
    records: 'bg-pooja-50',
    settings: 'bg-pooja-50',
  };

  const bottomTabs = [
    ...(isAdmin ? [{ id: 'overview', label: t('navHome'), icon: Home }] : []),
    ...(canAccessSection('daily-entry') ? [{ id: 'daily-entry', label: t('navSell'), icon: Droplets }] : []),
    ...(canAccessSection('cow-groups') ? [{ id: 'cow-groups', label: t('navProduction'), icon: Users }] : []),
    ...(isAdmin ? [
      { id: 'calves', label: t('navCattle'), icon: Baby },
      { id: 'records', label: t('navBills'), icon: BarChart3 },
    ] : []),
  ];

  const sectionLinks = [
    { id: 'overview', label: t('navHome'), icon: Home },
    { id: 'daily-entry', label: t('navSell'), icon: Droplets },
    { id: 'cow-groups', label: t('navProduction'), icon: Users },
    { id: 'calves', label: t('navCattle'), icon: Baby },
    { id: 'records', label: t('navBillsRecords'), icon: BarChart3 },
    { id: 'expenses', label: t('navExpensesProfit'), icon: Receipt },
    { id: 'inventory', label: t('navInventory'), icon: Package },
    { id: 'report', label: t('navReport'), icon: FileText },
    { id: 'settings', label: t('navSettings'), icon: Settings2 },
  ].filter(section => canAccessSection(section.id));

  const pageTitles: Record<string, { title: string; subtitle: string }> = {
    'daily-entry': { title: t('pageDailyEntryTitle'), subtitle: t('pageDailyEntrySub') },
    overview: { title: t('pageOverviewTitle'), subtitle: t('pageOverviewSub') },
    records: { title: t('pageRecordsTitle'), subtitle: t('pageRecordsSub') },
    'cow-groups': { title: t('pageProductionTitle'), subtitle: t('pageProductionSub') },
    calves: { title: t('pageCalvesTitle'), subtitle: t('pageCalvesSub') },
    'cow-health': { title: t('pageCowHealthTitle'), subtitle: t('pageCowHealthSub') },
    expenses: { title: t('pageExpensesTitle'), subtitle: t('pageExpensesSub') },
    inventory: { title: t('pageInventoryTitle'), subtitle: t('pageInventorySub') },
    report: { title: t('pageReportTitle'), subtitle: t('pageReportSub') },
    settings: { title: t('pageSettingsTitle'), subtitle: t('pageSettingsSub') },
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Header
        isAdmin={isAdmin}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenBill={handleOpenDefaultBill}
        onLogout={handleLogout}
        userEmail={authEmail ?? ''}
        farmName={farmMembership?.farm_name ?? ''}
        roleLabel={farmMembership?.role ?? 'admin'}
      />

      <main className="mx-auto w-full max-w-[480px] flex-1 px-4 pb-6 pt-4 sm:max-w-[768px] sm:px-5 lg:max-w-[1440px] lg:px-8 lg:py-6">
        <div className="flex min-w-0 items-start gap-6">
          <aside
            className="sticky top-24 hidden w-60 shrink-0 flex-col rounded-2xl border border-ink-200/80 bg-white p-3 shadow-panel lg:flex"
            aria-label="Dashboard page navigation"
          >
            <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">
              {t('menu')}
            </p>
            <nav className="space-y-0.5">
              {sectionLinks.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => navigateToSection(id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                    currentSection === id
                      ? `${tabIconBg[id] ?? 'bg-pooja-50'} ${tabAccent[id] ?? 'text-pooja-600'}`
                      : 'text-ink-600 hover:bg-ink-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </nav>
            {isAdmin && (
              <>
                <div className="my-3 border-t border-ink-100" />
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                  {t('rateAndPricing')}
                </p>
                <button
                  onClick={() => setShowChartModal(true)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink-600 transition hover:bg-ink-50"
                >
                  <FileText className="h-4 w-4 shrink-0 text-dairy-600" />
                  {t('rateChart')}
                </button>
              </>
            )}
          </aside>

          <div className="w-full min-w-0 flex-1 space-y-5">
            {currentSection !== 'overview' && (
              <div>
                <h2 className="text-xl font-bold tracking-tight text-ink-900 sm:text-2xl">
                  {pageTitles[currentSection].title}
                </h2>
                {pageTitles[currentSection].subtitle && (
                  <p className="mt-1 hidden text-sm text-ink-500 sm:block">
                    {pageTitles[currentSection].subtitle}
                  </p>
                )}
              </div>
            )}

            {currentSection === 'overview' && (
              <OverviewPage
                onOpenBillForPeriod={handleOpenBillForPeriod}
                onOpenChart={setChartMetric}
                onNavigate={navigateToSection}
                isAdmin={isAdmin}
              />
            )}

            {currentSection === 'daily-entry' && (
              <section aria-labelledby="daily-entry-heading">
                <DailyEntrySection />
              </section>
            )}

            {currentSection === 'records' && (
              <RecordsBillingPage
                onOpenBillForPeriod={handleOpenBillForPeriod}
                onSelectDateForEdit={(date) => {
                  setSelectedDate(date);
                  navigateToSection('daily-entry');
                }}
              />
            )}

            {currentSection === 'cow-groups' && <CowGroupRecords isAdmin={isAdmin} />}

            {currentSection === 'calves' && showCattleHub && (
              <section className="grid gap-4 sm:grid-cols-2" aria-label="Cattle sections">
                <button
                  type="button"
                  onClick={() => navigateToSection('cow-health')}
                  className="flex min-h-36 flex-col items-start justify-between rounded-2xl border border-ink-200 bg-white p-5 text-left shadow-panel transition hover:border-pooja-300 hover:bg-pooja-50/40"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-pooja-50 text-pooja-700">
                    <Users className="h-5 w-5" />
                  </span>
                  <span className="mt-5 text-lg font-semibold text-ink-900">{t('navCow')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCattleHub(false)}
                  className="flex min-h-36 flex-col items-start justify-between rounded-2xl border border-ink-200 bg-white p-5 text-left shadow-panel transition hover:border-amber-300 hover:bg-amber-50/40"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <Baby className="h-5 w-5" />
                  </span>
                  <span className="mt-5 text-lg font-semibold text-ink-900">{t('navCalves')}</span>
                </button>
              </section>
            )}

            {currentSection === 'calves' && !showCattleHub && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowCattleHub(true)}
                  className="text-sm font-semibold text-pooja-700 hover:text-pooja-800"
                >
                  ← {t('navBackToCattle')}
                </button>
                <CalfManager view="calves" />
              </div>
            )}

            {currentSection === 'cow-health' && <CalfManager view="cows" />}

            {currentSection === 'expenses' && <ExpensesManager />}
            {currentSection === 'inventory' && <FarmOperationsPage view="inventory" />}
            {currentSection === 'report' && <ReportPage />}

            {currentSection === 'settings' && (
              <SettingsPage
                onOpenRateChart={() => setShowChartModal(true)}
                onLogout={handleLogout}
                onFarmUpdated={() => setAuthVersion(version => version + 1)}
                isAdmin={isAdmin}
                farmId={farmMembership?.farm_id ?? ''}
                farmName={farmMembership?.farm_name ?? ''}
                userEmail={authEmail ?? ''}
                roleLabel={farmMembership?.role ?? 'admin'}
              />
            )}
          </div>
        </div>
      </main>

      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(22,21,18,0.06)] lg:hidden"
        aria-label="Main"
      >
        <div
          className={`mx-auto grid w-full max-w-[480px] sm:max-w-[768px] ${
            bottomTabs.length + 1 >= 6
              ? 'grid-cols-6'
              : bottomTabs.length + 1 === 5
              ? 'grid-cols-5'
              : bottomTabs.length + 1 === 4
              ? 'grid-cols-4'
              : bottomTabs.length + 1 === 3
              ? 'grid-cols-3'
              : 'grid-cols-2'
          }`}
        >
          {bottomTabs.map(({ id, label, icon: Icon }) => {
            const active = currentSection === id && !showMore;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setShowMore(false);
                  navigateToSection(id);
                }}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  active ? (tabAccent[id] ?? 'text-pooja-600') : 'text-ink-500'
                }`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full ${active ? (tabIconBg[id] ?? 'bg-pooja-50') : ''}`}>
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
                </span>
                <span className="truncate px-1">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowMore((open) => !open)}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              showMore ? 'text-ink-800' : 'text-ink-500'
            }`}
          >
            <span className={`flex h-8 w-12 items-center justify-center rounded-full ${showMore ? 'bg-ink-100' : ''}`}>
              <MoreHorizontal className="h-5 w-5" />
            </span>
            {t('more')}
          </button>
        </div>
      </nav>

      {showMore && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink-900/40"
            aria-label={t('close')}
            onClick={() => setShowMore(false)}
          />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[480px] rounded-t-3xl bg-white p-3 pb-20 shadow-panel sm:max-w-[768px]">
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-400">
              {t('more')}
            </p>
            {isAdmin && (
              <>
                <button type="button" onClick={() => { setShowMore(false); navigateToSection('expenses'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                  <Receipt className="h-4 w-4 text-pooja-600" /> {t('navExpensesProfit')}
                </button>
                <button type="button" onClick={() => { setShowMore(false); navigateToSection('inventory'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                  <Package className="h-4 w-4 text-pooja-600" /> {t('navInventory')}
                </button>
                <button type="button" onClick={() => { setShowMore(false); setShowChartModal(true); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                  <FileText className="h-4 w-4 text-dairy-600" /> {t('rateChart')}
                </button>
                <button type="button" onClick={() => { setShowMore(false); setShowSettingsModal(true); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                  <Settings2 className="h-4 w-4 text-pooja-600" /> {t('rateSettings')}
                </button>
                <button type="button" onClick={() => { setShowMore(false); navigateToSection('report'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                  <FileText className="h-4 w-4 text-dairy-600" /> {t('navReport')}
                </button>
              </>
            )}
            {!isAdmin && canAccessSection('expenses') && (
              <button type="button" onClick={() => { setShowMore(false); navigateToSection('expenses'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                <Receipt className="h-4 w-4 text-pooja-600" /> {t('navExpenses')}
              </button>
            )}
            {!isAdmin && canAccessSection('calves') && (
              <button type="button" onClick={() => { setShowMore(false); navigateToSection('calves'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                <Baby className="h-4 w-4 text-amber-600" /> {t('navCattle')}
              </button>
            )}
            {!isAdmin && canAccessSection('inventory') && (
              <button type="button" onClick={() => { setShowMore(false); navigateToSection('inventory'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                <Package className="h-4 w-4 text-pooja-600" /> {t('navInventory')}
              </button>
            )}
            {!isAdmin && canAccessSection('records') && (
              <button type="button" onClick={() => { setShowMore(false); navigateToSection('records'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                <BarChart3 className="h-4 w-4 text-pooja-600" /> {t('navBillsRecords')}
              </button>
            )}
            {!isAdmin && canAccessSection('report') && (
              <button type="button" onClick={() => { setShowMore(false); navigateToSection('report'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                <FileText className="h-4 w-4 text-dairy-600" /> {t('navReport')}
              </button>
            )}
            <button type="button" onClick={() => { setShowMore(false); navigateToSection('settings'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
              <Settings2 className="h-4 w-4 text-pooja-600" /> {t('navSettings')}
            </button>
            <button type="button" onClick={() => { setShowMore(false); handleLogout(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-rose-700 active:bg-rose-50">
              {t('logout')}
            </button>
          </div>
        </div>
      )}

      <footer className="no-print hidden border-t border-ink-200 bg-white py-4 text-center text-xs text-ink-400 lg:block">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <p>© {new Date().getFullYear()} {t('appName')}</p>
          <p>{t('footerTagline')}</p>
        </div>
      </footer>

      {showChartModal && (
        <RateChartViewerModal onClose={() => setShowChartModal(false)} onSaved={() => refreshData()} />
      )}
      {showSettingsModal && <RateSettingsModal onClose={() => setShowSettingsModal(false)} />}
      {billPeriod && (
        <PrintableBillModal period={billPeriod} onClose={() => setBillPeriod(null)} />
      )}
      {chartMetric && (
        <MetricChartSheet metric={chartMetric} onClose={() => setChartMetric(null)} />
      )}
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <DairyProvider>
        <DashboardContent />
      </DairyProvider>
    </LanguageProvider>
  );
}
