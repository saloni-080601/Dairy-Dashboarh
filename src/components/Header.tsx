import React from 'react';
import { useDairy } from '../context/DairyContext';
import { useLanguage } from '../context/LanguageContext';
import { Printer, Milk, RefreshCw } from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  onOpenSettings: () => void;
  onOpenSupabase?: () => void;
  onOpenBill: () => void;
  onLogout: () => void;
  userEmail: string;
  farmName: string;
  roleLabel: string;
}

export const Header: React.FC<HeaderProps> = ({
  isAdmin,
  onOpenBill,
  onLogout,
  userEmail,
  farmName,
  roleLabel,
}) => {
  const { isLoading, refreshData, rateSettings } = useDairy();
  const { t } = useLanguage();

  const translatedRole = roleLabel.toLowerCase() === 'admin' ? t('admin') : t('staff');

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm shadow-[0_1px_0_rgba(22,21,18,0.08)]">
      <div className="h-1 bg-gradient-to-r from-pooja-500 via-pooja-600 to-amber-500" />
      <div className="mx-auto flex w-full max-w-[480px] items-center justify-between gap-3 px-4 py-2.5 sm:max-w-[768px] sm:px-5 lg:max-w-[1440px] lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pooja-500 to-pooja-700 text-white shadow-sm">
            <Milk className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-tight tracking-tight text-ink-900">
              {farmName || rateSettings.dairy_name || t('appName')}
            </h1>
            <p className="truncate text-xs text-ink-500">
              <span>
                {rateSettings.center_code
                  ? `${t('centerLabel')} ${rateSettings.center_code}`
                  : t('todaysMilkDesk')}
              </span>
              <span className="mx-1.5">·</span>
              <span className="font-medium text-pooja-700">{translatedRole}</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            className="hidden max-w-44 truncate text-xs text-ink-500 md:block"
            title={userEmail}
          >
            {userEmail}
          </span>
          <button
            onClick={onLogout}
            className="hidden rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-700 transition hover:bg-ink-50 sm:inline-flex"
            title={t('logout')}
          >
            {t('logout')}
          </button>

          {isAdmin && (
            <button
              onClick={onOpenBill}
              className="btn-primary min-h-10 px-3 py-2 text-xs shadow-sm"
              title={t('tenDayBill')}
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('tenDayBill')}</span>
            </button>
          )}

          <button
            onClick={() => void refreshData()}
            disabled={isLoading}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-500 transition hover:bg-ink-50 hover:text-ink-900 disabled:opacity-60"
            title={t('refreshData')}
            aria-label={t('refreshData')}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin text-pooja-700' : ''}`} />
          </button>
        </div>
      </div>
    </header>
  );
};
