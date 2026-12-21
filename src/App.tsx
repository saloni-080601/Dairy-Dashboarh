import React, { useEffect, useMemo, useState } from 'react';
import { format, getDaysInMonth, parseISO } from 'date-fns';
import { DairyProvider, useDairy } from './context/DairyContext';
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
import { SupabaseConfigModal } from './components/SupabaseConfigModal';
import { RateChartViewerModal } from './components/RateChartViewerModal';
import { LoginPage } from './components/LoginPage';
import { CowGroupRecords } from './components/CowGroupRecords';
import { MonthlySummaryTable } from './components/MonthlySummaryTable';
import { ExpensesManager } from './components/ExpensesManager';
import { CalfManager } from './components/CalfManager';
import { TenDayPeriod } from './types/dairy';
import { getSupabaseClient } from './lib/supabase';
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
  ShieldCheck,
  MoreHorizontal,
} from 'lucide-react';

interface RecordsBillingPageProps {
  onOpenBillForPeriod: (period: TenDayPeriod) => void;
  onSelectDateForEdit: (date: string) => void;
}

const RecordsBillingPage: React.FC<RecordsBillingPageProps> = ({
  onOpenBillForPeriod,
  onSelectDateForEdit,
}) => {
  const [tab, setTab] = useState<'ten-day' | 'records' | 'monthly'>('ten-day');

  const tabs = [
    { id: 'ten-day' as const, label: '10-day bill', icon: CalendarDays },
    { id: 'records' as const, label: 'Daily records', icon: ClipboardList },
    { id: 'monthly' as const, label: 'Monthly total', icon: CalendarRange },
  ];

  return (
    <div className="space-y-5">
      <div className="flex gap-1 rounded-lg bg-ink-100 p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${
              tab === id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{label}</span>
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
};
const ENTRY_SECTIONS = new Set(['daily-entry', 'cow-groups']);

function getSectionFromPath(pathname: string): string {
  if (pathname === '/overview') return 'overview';
  return Object.entries(SECTION_PATHS).find(([, path]) => path === pathname)?.[0] ?? 'overview';
}

const OverviewPage: React.FC<OverviewPageProps> = ({ onOpenBillForPeriod, onOpenChart, onNavigate, isAdmin }) => {
  const { dailyRecords, selectedDate, setSelectedDate } = useDairy();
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

    return {
      monthKey: mKey,
      monthStart: mStart,
      daysInMonth: dInMonth,
      monthLabel: mLabel,
      monthShort: mShort,
      todayCycle: cycle,
    };
  }, [selectedDate]);

  const [selectedCycle, setSelectedCycle] = useState<1 | 2 | 3>(todayCycle);

  useEffect(() => {
    setSelectedCycle(todayCycle);
  }, [todayCycle, monthKey]);

  // Changes the billing month while keeping the current day-of-month (clamped to the month's length).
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
    { id: 'daily-entry', label: 'Milk Entry', icon: Droplets },
    { id: 'cow-groups', label: 'Cow Milk', icon: Users },
    ...(isAdmin ? [{ id: 'records', label: 'Bills', icon: BarChart3 }] : []),
  ];

  return (
    <div className="space-y-5">
      <DailySummaryCard onOpenChart={onOpenChart} />

      <nav className={`grid gap-2 ${shortcuts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} aria-label="Quick actions">
        {shortcuts.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            className="flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white text-xs font-semibold text-ink-800 shadow-panel active:bg-pooja-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-pooja-50 text-pooja-700">
              <Icon className="h-4 w-4" />
            </span>
            {label}
          </button>
        ))}
      </nav>

      <section className="space-y-3" aria-labelledby="month-heading">
        <h3 id="month-heading" className="text-base font-semibold text-ink-900">{monthLabel}</h3>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            title="Month milk"
            value={monthSummary.litres.toLocaleString('en-IN')}
            unit="L"
            subtitle={`${monthSummary.days} days recorded`}
            icon={<Droplets className="h-4 w-4" />}
            tone="blue"
            onClick={() => onOpenChart('milk')}
          />
          <StatCard
            title="Month money"
            value={`₹${monthSummary.amount.toLocaleString('en-IN')}`}
            subtitle="All 3 billing cycles"
            icon={<Coins className="h-4 w-4" />}
            tone="orange"
            onClick={() => onOpenChart('money')}
          />
          <StatCard
            title="Average price"
            value={monthRate ? `₹${monthRate.toFixed(2)}` : '₹0.00'}
            subtitle="Rupees per litre"
            icon={<Gauge className="h-4 w-4" />}
            tone="green"
            onClick={() => onOpenChart('rate')}
          />
          <StatCard
            title="This cycle"
            value={todayCycle === 1 ? '1–10' : todayCycle === 2 ? '11–20' : `21–${daysInMonth}`}
            subtitle={`${monthShort} · cycle ${todayCycle} of 3`}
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
            ? `Since ${format(parseISO(lifetimeRevenue.firstRecordDate), 'd MMM yyyy')}`
            : 'All records'}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard
            title="Total earned"
            value={`₹${lifetimeRevenue.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            subtitle="Every saved day"
            icon={<Wallet className="h-4 w-4" />}
            tone="orange"
            onClick={() => onOpenChart('money')}
          />
          <StatCard
            title="Days recorded"
            value={recordDays}
            subtitle="Days with milk"
            icon={<CalendarDays className="h-4 w-4" />}
            tone="amber"
          />
          <StatCard
            title="Average / day"
            value={`₹${averagePerDay.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            subtitle="Money across all days"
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
  type AuthRole = 'admin' | 'entry';

  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState<boolean>(false);
  const [showChartModal, setShowChartModal] = useState<boolean>(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authRole, setAuthRole] = useState<AuthRole>('entry');
  const [authReady, setAuthReady] = useState(false);
  const [authVersion, setAuthVersion] = useState(0);
  const [billPeriod, setBillPeriod] = useState<TenDayPeriod | null>(null);
  const [chartMetric, setChartMetric] = useState<ChartMetric | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [activeSection, setActiveSection] = useState(() => getSectionFromPath(window.location.pathname));
  const previewDashboard = import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === '1';
  const isAdmin = authRole === 'admin' || previewDashboard;

  useEffect(() => {
    const syncSectionFromPath = () => setActiveSection(getSectionFromPath(window.location.pathname));
    window.addEventListener('popstate', syncSectionFromPath);
    return () => window.removeEventListener('popstate', syncSectionFromPath);
  }, []);

  const navigateToSection = (section: string) => {
    if (!isAdmin && !ENTRY_SECTIONS.has(section)) section = 'daily-entry';
    const path = SECTION_PATHS[section];
    if (!path) return;
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    setActiveSection(section);
  };

  useEffect(() => {
    if (!authReady || !authEmail || isAdmin || ENTRY_SECTIONS.has(activeSection)) return;
    window.history.replaceState({}, '', SECTION_PATHS['daily-entry']);
    setActiveSection('daily-entry');
  }, [authReady, authEmail, isAdmin, activeSection]);

  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();
    if (!client) {
      setAuthEmail(null);
      setAuthRole('entry');
      setAuthReady(true);
      return;
    }

    setAuthReady(false);
    client.auth.getSession().then(({ data }) => {
      if (active) {
        const user = data.session?.user;
        setAuthEmail(user?.email ?? null);
        setAuthRole(user?.app_metadata?.role === 'admin' ? 'admin' : 'entry');
        setAuthReady(true);
      }
    }).catch(() => {
      if (active) setAuthReady(true);
    });

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (active) {
        const user = session?.user;
        setAuthEmail(user?.email ?? null);
        setAuthRole(user?.app_metadata?.role === 'admin' ? 'admin' : 'entry');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [authVersion]);

  const handleLogout = async () => {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
    setAuthEmail(null);
    setAuthRole('entry');
  };

  const handleSupabaseModalClose = () => {
    setShowSupabaseModal(false);
    setAuthVersion(version => version + 1);
  };

  if (!authReady) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-ink-500">Loading…</div>;
  }

  if (!authEmail && !previewDashboard) {
    return (
      <>
        <LoginPage onLogin={() => setAuthVersion(version => version + 1)} onOpenSupabase={() => setShowSupabaseModal(true)} />
        {showSupabaseModal && <SupabaseConfigModal onClose={handleSupabaseModalClose} />}
      </>
    );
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

  const currentSection = isAdmin || ENTRY_SECTIONS.has(activeSection) ? activeSection : 'overview';

  const tabAccent: Record<string, string> = {
    overview: 'text-pooja-600',
    'daily-entry': 'text-dairy-600',
    'cow-groups': 'text-pooja-600',
    calves: 'text-amber-600',
    'cow-health': 'text-rose-600',
    records: 'text-pooja-600',
  };
  const tabIconBg: Record<string, string> = {
    overview: 'bg-pooja-50',
    'daily-entry': 'bg-dairy-50',
    'cow-groups': 'bg-pooja-50',
    calves: 'bg-amber-50',
    'cow-health': 'bg-rose-50',
    records: 'bg-pooja-50',
  };

  const bottomTabs = [
    ...(isAdmin ? [{ id: 'overview', label: 'Home', icon: Home }] : []),
    { id: 'daily-entry', label: 'Milk Entry', icon: Droplets },
    { id: 'cow-groups', label: 'Cows', icon: Users },
    ...(isAdmin ? [
      { id: 'calves', label: 'Calves', icon: Baby },
      { id: 'records', label: 'Bills', icon: BarChart3 },
    ] : []),
  ];

  const sectionLinks = [
    { id: 'overview', label: 'Home', icon: Home },
    { id: 'daily-entry', label: 'Daily Milk Entry', icon: Droplets },
    { id: 'cow-groups', label: 'Cows Milk', icon: Users },
    { id: 'calves', label: 'Calves & Health', icon: Baby },
    { id: 'cow-health', label: 'Cow Breeding & Health', icon: ShieldCheck },
    { id: 'records', label: 'Bills & Records', icon: BarChart3 },
    { id: 'expenses', label: 'Expenses & Profit', icon: Receipt },
  ].filter(section => isAdmin || ENTRY_SECTIONS.has(section.id));

  const pageTitles: Record<string, { title: string; subtitle: string }> = {
    'daily-entry': { title: 'Daily Milk Entry', subtitle: 'Enter litres, fat, and lactometer reading. The price is calculated for you.' },
    overview: { title: 'Overview', subtitle: 'Today’s milk, this month, and the graph behind every number.' },
    records: { title: 'Bills & Records', subtitle: '10-day bill, day-by-day records, and the monthly total.' },
    'cow-groups': { title: 'Cows Milk', subtitle: 'Daily morning and evening milk from each cow, plus monthly totals and trends.' },
    calves: { title: 'Calves', subtitle: 'Calf directory, feeding guide, and day-to-day care.' },
    'cow-health': { title: 'Cow Breeding & Health', subtitle: 'Mother cows, breeding & pregnancy tracker, and health records.' },
    expenses: { title: 'Expenses & Profit', subtitle: 'Feed, medicine, and dairy costs next to milk income and net profit.' },
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Header
        isAdmin={isAdmin}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenSupabase={() => setShowSupabaseModal(true)}
        onOpenBill={handleOpenDefaultBill}
        onLogout={handleLogout}
        userEmail={authEmail ?? ''}
      />

      <main className="mx-auto w-full max-w-[480px] flex-1 px-4 pb-6 pt-4 sm:px-5 lg:max-w-[1440px] lg:px-8 lg:py-6">
        <div className="flex min-w-0 items-start gap-6">
          <aside
            className="sticky top-24 hidden w-56 shrink-0 flex-col rounded-xl border border-ink-200/80 bg-white p-3 shadow-panel lg:flex"
            aria-label="Dashboard page navigation"
          >
            <p className="px-3 pb-2 pt-1 text-xs font-semibold text-ink-400">Menu</p>
            <nav className="space-y-0.5">
              {sectionLinks.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => navigateToSection(id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${
                    currentSection === id
                      ? `${tabIconBg[id] ?? 'bg-pooja-50'} ${tabAccent[id] ?? 'text-pooja-600'}`
                      : 'text-ink-600 hover:bg-ink-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />{label}
                </button>
              ))}
            </nav>
            {isAdmin && (
              <>
                <div className="my-3 border-t border-ink-100" />
                <p className="px-3 pb-1 text-xs font-semibold text-ink-400">Rate & Pricing</p>
                <button onClick={() => setShowChartModal(true)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-ink-600 hover:bg-ink-50">
                  <FileText className="h-4 w-4 shrink-0 text-dairy-600" />Rate Chart
                </button>
                <button onClick={() => setShowSettingsModal(true)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-ink-600 hover:bg-ink-50">
                  <Settings2 className="h-4 w-4 shrink-0 text-pooja-600" />Rate Settings
                </button>
              </>
            )}
          </aside>

          <div className="min-w-0 w-full flex-1 space-y-4">
            {currentSection !== 'overview' && (
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-ink-900">{pageTitles[currentSection].title}</h2>
                <p className="mt-0.5 hidden text-sm text-ink-500 sm:block">{pageTitles[currentSection].subtitle}</p>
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

            {currentSection === 'calves' && <CalfManager view="calves" />}

            {currentSection === 'cow-health' && <CalfManager view="cows" />}

            {currentSection === 'expenses' && <ExpensesManager />}
          </div>
        </div>
      </main>

      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(22,21,18,0.06)] lg:hidden"
        aria-label="Main"
      >
          <div className={`mx-auto grid w-full max-w-[480px] ${bottomTabs.length + 1 === 6 ? 'grid-cols-6' : 'grid-cols-4'}`}>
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
                  {label}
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
              More
            </button>
          </div>
        </nav>

        {showMore && (
          <div className="fixed inset-0 z-30 lg:hidden">
            <button type="button" className="absolute inset-0 bg-ink-900/40" aria-label="Close menu" onClick={() => setShowMore(false)} />
            <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[480px] rounded-t-3xl bg-white p-3 pb-6 shadow-panel">
              <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-400">More</p>
              {isAdmin && (
                <>
                  <button type="button" onClick={() => { setShowMore(false); navigateToSection('cow-health'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                    <ShieldCheck className="h-4 w-4 text-rose-600" /> Cow Breeding & Health
                  </button>
                  <button type="button" onClick={() => { setShowMore(false); navigateToSection('expenses'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                    <Receipt className="h-4 w-4 text-pooja-600" /> Expenses & Profit
                  </button>
                  <button type="button" onClick={() => { setShowMore(false); setShowChartModal(true); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                    <FileText className="h-4 w-4 text-dairy-600" /> Rate Chart
                  </button>
                  <button type="button" onClick={() => { setShowMore(false); setShowSettingsModal(true); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                    <Settings2 className="h-4 w-4 text-pooja-600" /> Rate Settings
                  </button>
                </>
              )}
              <button type="button" onClick={() => { setShowMore(false); handleLogout(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-ink-800 active:bg-ink-50">
                Log out
              </button>
            </div>
          </div>
        )}

      <footer className="no-print hidden border-t border-ink-200 bg-white py-4 text-center text-xs text-ink-400 lg:block">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <p>© {new Date().getFullYear()} DairyFlow</p>
          <p>Milk, price, and bills in one place</p>
        </div>
      </footer>

      {showChartModal && (
        <RateChartViewerModal onClose={() => setShowChartModal(false)} onSaved={() => refreshData()} />
      )}
      {showSettingsModal && <RateSettingsModal onClose={() => setShowSettingsModal(false)} />}
      {showSupabaseModal && <SupabaseConfigModal onClose={handleSupabaseModalClose} />}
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
    <DairyProvider>
      <DashboardContent />
    </DairyProvider>
  );
}
