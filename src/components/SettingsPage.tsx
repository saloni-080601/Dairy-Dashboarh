import React, { useEffect, useState } from 'react';
import { useDairy } from '../context/DairyContext';
import { useLanguage } from '../context/LanguageContext';
import { StaffManagementPage } from './StaffManagementPage';
import { RateSettingsModal } from './RateSettingsModal';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Globe,
  KeyRound,
  Languages,
  LogOut,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  UserCircle2,
  Users,
} from 'lucide-react';
import {
  fetchMyDairyFarmDetails,
  getSupabaseClient,
  updateMyDairyFarmDetails,
  updateMyPassword,
  updateMyProfile,
} from '../lib/supabase';
import { Language } from '../lib/i18n';

interface SettingsPageProps {
  onOpenRateChart: () => void;
  onOpenSupabase?: () => void;
  onLogout?: () => void;
  onFarmUpdated?: () => void;
  isAdmin?: boolean;
  farmId?: string;
  farmName?: string;
  userEmail?: string;
  roleLabel?: string;
}

type SettingsTab =
  | 'language'
  | 'profile'
  | 'farm'
  | 'rate'
  | 'chart'
  | 'staff'
  | 'account';

interface FeedbackState {
  type: 'success' | 'error';
  text: string;
}

const FeedbackBanner: React.FC<{ feedback: FeedbackState | null }> = ({ feedback }) => {
  if (!feedback) return null;
  const isError = feedback.type === 'error';
  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
        isError
          ? 'border-rose-200 bg-rose-50 text-rose-800'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {isError ? (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      )}
      <span>{feedback.text}</span>
    </div>
  );
};

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onOpenRateChart,
  onLogout,
  onFarmUpdated,
  isAdmin = true,
  farmId = '',
  farmName = '',
  userEmail = '',
  roleLabel = 'admin',
}) => {
  const {
    rateSettings,
    updateSettings,
    isSupabaseConnected,
    syncDataToSupabase,
  } = useDairy();
  const { language, setLanguage, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<SettingsTab>('language');

  // Language feedback
  const [langFeedback, setLangFeedback] = useState<FeedbackState | null>(null);
  const [isSavingLang, setIsSavingLang] = useState(false);

  // Profile state
  const [displayName, setDisplayName] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<FeedbackState | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFeedback, setPasswordFeedback] = useState<FeedbackState | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Farm details state
  const [dairyFarmName, setDairyFarmName] = useState(farmName || rateSettings.dairy_name || '');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmPhone, setFarmPhone] = useState(rateSettings.phone || '');
  const [centerCode, setCenterCode] = useState(rateSettings.center_code || '');
  const [farmerName, setFarmerName] = useState(rateSettings.farmer_name || '');
  const [pregnancyCheckDays, setPregnancyCheckDays] = useState(
    String(rateSettings.pregnancy_check_days)
  );
  const [farmFeedback, setFarmFeedback] = useState<FeedbackState | null>(null);
  const [isSavingFarm, setIsSavingFarm] = useState(false);
  const [isLoadingFarm, setIsLoadingFarm] = useState(false);

  // Account state
  const [isSyncing, setIsSyncing] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<FeedbackState | null>(null);

  // Sync user display name from Supabase Auth
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getUser().then(({ data }) => {
      const meta = data.user?.user_metadata ?? {};
      if (meta.full_name) setDisplayName(String(meta.full_name));
    }).catch(() => {});
  }, []);

  // Load farm details from dairy_farms table
  useEffect(() => {
    if (!farmId || !isAdmin) return;
    let active = true;
    setIsLoadingFarm(true);
    fetchMyDairyFarmDetails(farmId).then(({ data }) => {
      if (!active || !data) {
        setIsLoadingFarm(false);
        return;
      }
      setDairyFarmName(data.name || rateSettings.dairy_name || '');
      setFarmLocation(data.location || '');
      setFarmPhone(data.phone || rateSettings.phone || '');
      setIsLoadingFarm(false);
    }).catch(() => {
      if (active) setIsLoadingFarm(false);
    });
    return () => { active = false; };
  }, [farmId, isAdmin]);

  useEffect(() => {
    setCenterCode(rateSettings.center_code || '');
    setFarmerName(rateSettings.farmer_name || '');
    setPregnancyCheckDays(String(rateSettings.pregnancy_check_days));
    if (!farmPhone && rateSettings.phone) setFarmPhone(rateSettings.phone);
  }, [rateSettings]);

  const navItems: {
    id: SettingsTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }[] = [
    {
      id: 'language',
      label: t('settingsTabLanguage'),
      desc: t('settingsTabLanguageDesc'),
      icon: Languages,
    },
    {
      id: 'profile',
      label: t('settingsTabProfile'),
      desc: t('settingsTabProfileDesc'),
      icon: UserCircle2,
    },
    {
      id: 'farm',
      label: t('settingsTabFarm'),
      desc: t('settingsTabFarmDesc'),
      icon: Building2,
      adminOnly: true,
    },
    {
      id: 'rate',
      label: t('settingsTabRate'),
      desc: t('settingsTabRateDesc'),
      icon: SlidersHorizontal,
      adminOnly: true,
    },
    {
      id: 'chart',
      label: t('settingsTabChart'),
      desc: t('settingsTabChartDesc'),
      icon: Table2,
      adminOnly: true,
    },
    {
      id: 'staff',
      label: t('settingsTabStaff'),
      desc: t('settingsTabStaffDesc'),
      icon: Users,
      adminOnly: true,
    },
    {
      id: 'account',
      label: t('settingsTabAccount'),
      desc: t('settingsTabAccountDesc'),
      icon: ShieldCheck,
    },
  ];

  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);
  const currentTab: SettingsTab = visibleNavItems.some((item) => item.id === activeTab)
    ? activeTab
    : 'language';

  const handleLanguageChange = async (lang: Language) => {
    if (lang === language && langFeedback?.type === 'success') return;
    setIsSavingLang(true);
    setLangFeedback(null);
    const { synced } = await setLanguage(lang);
    setIsSavingLang(false);
    setLangFeedback({
      type: synced ? 'success' : 'error',
      text: synced ? t('langSavedMessage') : t('langSaveError'),
    });
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileFeedback(null);
    const res = await updateMyProfile(displayName);
    setIsSavingProfile(false);
    setProfileFeedback(
      res.success
        ? { type: 'success', text: t('profileSavedSuccess') }
        : { type: 'error', text: res.error || t('profileSaveError') }
    );
  };

  const handleSavePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordFeedback(null);
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'error', text: t('passwordMinError') });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', text: t('passwordMismatchError') });
      return;
    }
    setIsSavingPassword(true);
    const res = await updateMyPassword(newPassword);
    setIsSavingPassword(false);
    if (res.success) {
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ type: 'success', text: t('passwordSavedSuccess') });
    } else {
      setPasswordFeedback({ type: 'error', text: res.error || t('errorGeneric') });
    }
  };

  const handleSaveFarmDetails = async (event: React.FormEvent) => {
    event.preventDefault();
    setFarmFeedback(null);

    const days = Number(pregnancyCheckDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setFarmFeedback({ type: 'error', text: t('pregnancyRangeError') });
      return;
    }

    setIsSavingFarm(true);
    const rateOk = await updateSettings({
      ...rateSettings,
      dairy_name: dairyFarmName.trim(),
      center_code: centerCode.trim(),
      farmer_name: farmerName.trim(),
      phone: farmPhone.trim(),
      pregnancy_check_days: days,
    });

    let farmOk = true;
    let farmErr = '';
    if (farmId) {
      const farmRes = await updateMyDairyFarmDetails(farmId, {
        name: dairyFarmName.trim() || farmName,
        location: farmLocation.trim(),
        phone: farmPhone.trim(),
      });
      farmOk = farmRes.success;
      farmErr = farmRes.error || '';
    }

    setIsSavingFarm(false);
    if (rateOk && farmOk) {
      setFarmFeedback({ type: 'success', text: t('farmDetailsSaved') });
      onFarmUpdated?.();
    } else {
      setFarmFeedback({
        type: 'error',
        text: farmErr || t('settingsSaveError'),
      });
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setAccountFeedback(null);
    const res = await syncDataToSupabase();
    setIsSyncing(false);
    if (res.success) {
      setAccountFeedback({
        type: 'success',
        text: t('accountSyncSuccess', { count: res.count }),
      });
    } else {
      setAccountFeedback({
        type: 'error',
        text: res.message || t('connectionError'),
      });
    }
  };

  const handleLogoutClick = () => {
    if (!onLogout) return;
    if (window.confirm(t('accountLogoutConfirm'))) {
      onLogout();
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Navigation Rail */}
        <aside className="min-w-0">
          {/* Mobile / Tablet pill & card grid */}
          <nav
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1 lg:gap-1 lg:rounded-2xl lg:border lg:border-ink-200/80 lg:bg-white lg:p-2.5 lg:shadow-panel"
            aria-label={t('settingsSectionNav')}
          >
            {visibleNavItems.map(({ id, label, desc, icon: Icon }) => {
              const active = currentTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition lg:border-transparent ${
                    active
                      ? 'border-pooja-300 bg-pooja-50 text-pooja-800 shadow-sm lg:shadow-none'
                      : 'border-ink-200/80 bg-white text-ink-700 hover:border-ink-300 hover:bg-ink-50 lg:bg-transparent'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      active
                        ? 'bg-pooja-600 text-white shadow-sm'
                        : 'bg-ink-100 text-ink-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold leading-tight">
                      {label}
                    </span>
                    <span className="mt-0.5 hidden truncate text-[11px] font-normal text-ink-500 sm:block">
                      {desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Section Content */}
        <div className="min-w-0 space-y-5">
          {/* 1. LANGUAGE PREFERENCES */}
          {currentTab === 'language' && (
            <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-panel sm:p-7">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pooja-50 text-pooja-700">
                  <Languages className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-ink-900">{t('langCardTitle')}</h3>
                  <p className="mt-1 text-sm text-ink-500">{t('langCardDesc')}</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {([
                  {
                    id: 'en' as Language,
                    native: 'English',
                    label: t('langEnglish'),
                    desc: t('langEnglishDesc'),
                    badge: 'EN',
                  },
                  {
                    id: 'hi' as Language,
                    native: 'हिन्दी',
                    label: t('langHindi'),
                    desc: t('langHindiDesc'),
                    badge: 'हिं',
                  },
                ]).map((opt) => {
                  const selected = language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isSavingLang}
                      onClick={() => void handleLanguageChange(opt.id)}
                      className={`group relative flex flex-col rounded-2xl border-2 p-5 text-left transition-all ${
                        selected
                          ? 'border-pooja-600 bg-pooja-50/70 shadow-sm ring-4 ring-pooja-600/10'
                          : 'border-ink-200 bg-white hover:border-pooja-300 hover:bg-ink-50/50'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${
                            selected
                              ? 'bg-pooja-600 text-white'
                              : 'bg-ink-100 text-ink-600 group-hover:bg-pooja-100 group-hover:text-pooja-700'
                          }`}
                        >
                          {opt.badge}
                        </span>
                        {selected ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-pooja-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                            <Check className="h-3 w-3" strokeWidth={3} />
                            {t('langActiveBadge')}
                          </span>
                        ) : (
                          <span className="h-5 w-5 rounded-full border-2 border-ink-300" />
                        )}
                      </div>
                      <p className="mt-4 text-xl font-bold text-ink-900">{opt.native}</p>
                      <p className="text-xs font-semibold text-pooja-700">{opt.label}</p>
                      <p className="mt-2 text-xs leading-relaxed text-ink-500">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center gap-2 rounded-xl bg-ink-50 px-4 py-3 text-xs text-ink-600">
                <Globe className="h-4 w-4 shrink-0 text-pooja-600" />
                <span>{t('langApplyNote')}</span>
              </div>

              <div className="mt-4">
                <FeedbackBanner feedback={langFeedback} />
              </div>
            </section>
          )}

          {/* 2. PROFILE SETTINGS */}
          {currentTab === 'profile' && (
            <div className="space-y-5">
              <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-panel sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                      <UserCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-ink-900">
                        {t('profileCardTitle')}
                      </h3>
                      <p className="mt-1 text-sm text-ink-500">{t('profileCardDesc')}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-pooja-50 px-3 py-1 text-xs font-semibold text-pooja-700">
                    {roleLabel.toLowerCase() === 'admin' ? t('admin') : t('staff')}
                  </span>
                </div>

                <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="field-label">{t('profileDisplayName')}</span>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={t('profileDisplayNamePlaceholder')}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">{t('profileEmailLabel')}</span>
                      <input
                        type="text"
                        disabled
                        value={userEmail || '—'}
                        className="field-input bg-ink-50 font-sans text-sm text-ink-500"
                      />
                    </label>
                  </div>

                  <FeedbackBanner feedback={profileFeedback} />

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="btn-primary px-5 shadow-sm"
                    >
                      {isSavingProfile ? t('saving') : t('profileSaveBtn')}
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-panel sm:p-7">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-ink-900">
                      {t('passwordCardTitle')}
                    </h3>
                    <p className="mt-1 text-sm text-ink-500">{t('passwordCardDesc')}</p>
                  </div>
                </div>

                <form onSubmit={handleSavePassword} className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="field-label">{t('newPasswordLabel')}</span>
                      <input
                        type="password"
                        minLength={6}
                        required
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">{t('confirmPasswordLabel')}</span>
                      <input
                        type="password"
                        minLength={6}
                        required
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                  </div>

                  <FeedbackBanner feedback={passwordFeedback} />

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={isSavingPassword}
                      className="btn-primary px-5 shadow-sm"
                    >
                      {isSavingPassword ? t('saving') : t('updatePasswordBtn')}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* 3. FARM DETAILS */}
          {currentTab === 'farm' && isAdmin && (
            <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-panel sm:p-7">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-ink-900">{t('farmCardTitle')}</h3>
                  <p className="mt-1 text-sm text-ink-500">{t('farmCardDesc')}</p>
                </div>
              </div>

              {isLoadingFarm ? (
                <p className="mt-6 text-sm text-ink-500">{t('loading')}</p>
              ) : (
                <form onSubmit={handleSaveFarmDetails} className="mt-6 space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="field-label">{t('farmDairyName')}</span>
                      <input
                        type="text"
                        required
                        value={dairyFarmName}
                        onChange={(e) => setDairyFarmName(e.target.value)}
                        placeholder={t('farmNamePlaceholder')}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">{t('farmCenterCode')}</span>
                      <input
                        type="text"
                        value={centerCode}
                        onChange={(e) => setCenterCode(e.target.value)}
                        placeholder="e.g. C-101"
                        className="field-input font-sans text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">{t('farmFarmerName')}</span>
                      <input
                        type="text"
                        value={farmerName}
                        onChange={(e) => setFarmerName(e.target.value)}
                        placeholder={t('yourNamePlaceholder')}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">{t('farmContactPhone')}</span>
                      <input
                        type="tel"
                        value={farmPhone}
                        onChange={(e) => setFarmPhone(e.target.value)}
                        placeholder={t('farmPhonePlaceholder')}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="field-label">{t('farmLocation')}</span>
                      <input
                        type="text"
                        value={farmLocation}
                        onChange={(e) => setFarmLocation(e.target.value)}
                        placeholder={t('locationPlaceholder')}
                        className="field-input font-sans text-sm"
                      />
                    </label>
                  </div>

                  {/* Pregnancy Check Days Reminder (preserved existing setting) */}
                  <div className="rounded-2xl border border-ink-200/80 bg-ink-50/70 p-4 sm:p-5">
                    <h4 className="text-sm font-semibold text-ink-900">
                      {t('pregnancyCheckTitle')}
                    </h4>
                    <p className="mt-0.5 text-xs text-ink-500">{t('pregnancyCheckDesc')}</p>
                    <div className="mt-3 max-w-[200px]">
                      <label htmlFor="pregnancy-check-days" className="field-label">
                        {t('checkAfterDays')}
                      </label>
                      <input
                        id="pregnancy-check-days"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        required
                        value={pregnancyCheckDays}
                        onChange={(event) =>
                          setPregnancyCheckDays(event.target.value.replace(/\D/g, '').slice(0, 3))
                        }
                        className="field-input bg-white text-sm font-semibold"
                      />
                    </div>
                  </div>

                  <FeedbackBanner feedback={farmFeedback} />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingFarm}
                      className="btn-primary px-6 shadow-sm"
                    >
                      {isSavingFarm ? t('saving') : t('saveSettingsBtn')}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* 5. RATE SETTINGS */}
          {currentTab === 'rate' && isAdmin && (
            <RateSettingsModal inline onClose={() => setActiveTab('farm')} />
          )}

          {/* 6. RATE CHART */}
          {currentTab === 'chart' && isAdmin && (
            <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-panel sm:p-7">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                  <Table2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-ink-900">
                    {t('rateChartCardTitle')}
                  </h3>
                  <p className="mt-1 max-w-2xl text-sm text-ink-500">
                    {t('rateChartCardDesc')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenRateChart}
                className="btn-primary mt-6 px-5 shadow-sm"
              >
                <ClipboardCheck className="h-4 w-4" />
                {t('openRateChartEditor')}
              </button>
            </section>
          )}

          {/* 7. STAFF MANAGEMENT */}
          {currentTab === 'staff' && isAdmin && <StaffManagementPage />}

          {/* 8. ACCOUNT SETTINGS */}
          {currentTab === 'account' && (
            <div className="space-y-5">
              <section className="rounded-2xl border border-ink-200/80 bg-white p-5 shadow-panel sm:p-7">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-ink-900">
                      {t('accountCardTitle')}
                    </h3>
                    <p className="mt-1 text-sm text-ink-500">{t('accountCardDesc')}</p>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-ink-200/80 bg-ink-50/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                      {t('accountStatusLabel')}
                    </p>
                    <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {t('active')} · {roleLabel.toLowerCase() === 'admin' ? t('admin') : t('staff')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-ink-200/80 bg-ink-50/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                      {t('accountDbLabel')}
                    </p>
                    <p
                      className={`mt-1.5 flex items-center gap-2 text-sm font-semibold ${
                        isSupabaseConnected ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      <Database className="h-4 w-4" />
                      {isSupabaseConnected ? t('connected') : t('notConnected')}
                    </p>
                  </div>
                </div>

                {/* Data Sync Row */}
                <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-ink-200/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-ink-900">
                      {t('accountSyncTitle')}
                    </h4>
                    <p className="mt-0.5 text-xs text-ink-500">{t('accountSyncDesc')}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleSync()}
                    className="btn-secondary shrink-0 px-4 py-2.5"
                  >
                    <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? t('accountSyncing') : t('accountSyncBtn')}
                  </button>
                </div>

                <div className="mt-4">
                  <FeedbackBanner feedback={accountFeedback} />
                </div>
              </section>

              {onLogout && (
                <section className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-panel sm:p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h4 className="text-base font-semibold text-ink-900">
                        {t('accountLogoutTitle')}
                      </h4>
                      <p className="mt-0.5 text-sm text-ink-500">{t('accountLogoutDesc')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <LogOut className="h-4 w-4" />
                      {t('accountLogoutBtn')}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
