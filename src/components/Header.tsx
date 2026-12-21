import React from 'react';
import { useDairy } from '../context/DairyContext';
import { Printer, Milk, RefreshCw } from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  onOpenSettings: () => void;
  onOpenSupabase: () => void;
  onOpenBill: () => void;
  onLogout: () => void;
  userEmail: string;
}

export const Header: React.FC<HeaderProps> = ({
  isAdmin,
  onOpenBill,
  onLogout,
  userEmail,
}) => {
  const {
    isLoading,
    refreshData,
    rateSettings,
  } = useDairy();

  return (
    <header className="sticky top-0 z-30 bg-white shadow-[0_1px_0_rgba(22,21,18,0.08)]">
      <div className="h-1 bg-pooja-600" />
      <div className="mx-auto flex w-full max-w-[480px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5 lg:max-w-[1440px] lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-pooja-600 text-white">
            <Milk className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-tight tracking-tight text-ink-900">
              {rateSettings.dairy_name || 'DairyFlow'}
            </h1>
            <p className="truncate text-xs text-ink-500">
              {rateSettings.center_code ? `Center ${rateSettings.center_code}` : 'Today’s milk desk'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden max-w-36 truncate text-xs text-ink-500 md:block" title={userEmail}>{userEmail}</span>
          <button onClick={onLogout} className="hidden rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50 sm:inline-flex" title="Logout">
            Log out
          </button>

          {isAdmin && (
            <button
              onClick={onOpenBill}
              className="btn-primary min-h-10 px-3 py-2 text-xs"
              title="Generate 10-day bill"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">10-Day Bill</span>
            </button>
          )}

          <button
            onClick={() => refreshData()}
            disabled={isLoading}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-500 hover:bg-ink-50 hover:text-ink-900"
            title="Refresh data"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin text-pooja-700' : ''}`} />
          </button>
        </div>
      </div>
    </header>
  );
};
