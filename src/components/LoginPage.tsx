import React, { useState } from 'react';
import { Building2, Globe, LockKeyhole, Milk } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase';
import { useLanguage } from '../context/LanguageContext';

interface LoginPageProps {
  onLogin: (user?: { id?: string; user_metadata?: Record<string, unknown> } | null) => void;
  onOpenSupabase?: () => void;
  isRecoveryMode?: boolean;
  onPasswordUpdated?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLogin,
  isRecoveryMode = false,
  onPasswordUpdated,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmPhone, setFarmPhone] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const client = getSupabaseClient();
    if (!client) {
      setError(t('connectSupabaseFirst'));
      return;
    }

    setIsLoading(true);
    try {
      if (isRecoveryMode) {
        const { error: updateError } = await client.auth.updateUser({ password });
        if (updateError) setError(updateError.message);
        else {
          setPassword('');
          setNotice(t('passwordUpdatedNotice'));
          onPasswordUpdated?.();
        }
        return;
      }
      if (isResettingPassword) {
        const resetIdentifier = email.trim();
        if (!resetIdentifier.includes('@')) {
          setError(t('staffResetError'));
          return;
        }
        const { error: resetError } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (resetError) setError(resetError.message);
        else setNotice(t('resetSentNotice'));
        return;
      }
      if (isCreatingAccount) {
        const { data, error: signUpError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              farm_name: farmName.trim(),
              farm_location: farmLocation.trim(),
              farm_phone: farmPhone.trim(),
            },
          },
        });
        if (signUpError) {
          setError(signUpError.status === 429 ? t('rateLimitError') : signUpError.message);
          return;
        }
        if (data.session) onLogin(data.session.user);
        else {
          setIsCreatingAccount(false);
          setNotice(t('signupSuccessNotice'));
        }
        return;
      }
      const loginIdentifier = email.trim();
      const loginEmail = loginIdentifier.includes('@')
        ? loginIdentifier
        : `${loginIdentifier.toLowerCase()}@staff.dairyflow.invalid`;
      const { data, error: authError } = await client.auth.signInWithPassword({ email: loginEmail, password });
      if (authError) {
        setError(authError.message);
        return;
      }
      onLogin(data.user);
    } catch {
      setError(t('loginFailedError'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-orange-50 via-white to-amber-50 p-4">
      <section className="w-full max-w-md rounded-3xl border border-orange-100/90 bg-white p-6 shadow-xl sm:p-9">
        {/* Compact Language Switcher */}
        <div className="mb-5 flex justify-end">
          <div
            className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-50 p-1"
            role="group"
            aria-label="Language"
          >
            <Globe className="ml-1.5 h-3.5 w-3.5 text-ink-400" />
            <button
              type="button"
              onClick={() => void setLanguage('en', { syncToAuth: false })}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                language === 'en' ? 'bg-white text-pooja-700 shadow-sm' : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => void setLanguage('hi', { syncToAuth: false })}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                language === 'hi' ? 'bg-white text-pooja-700 shadow-sm' : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <div className="mb-7 text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pooja-500 to-pooja-700 text-white shadow-sm">
            <Milk className="h-7 w-7" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">{t('appName')}</h1>
          <p className="mt-1 text-sm text-ink-500">{t('loginTagline')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-ink-800">
            <LockKeyhole className="h-4 w-4 text-pooja-600" />
            {isRecoveryMode
              ? t('recoveryHeading')
              : isResettingPassword
              ? t('resetHeading')
              : isCreatingAccount
              ? t('registerHeading')
              : t('loginHeading')}
          </h2>

          {isCreatingAccount && !isRecoveryMode && !isResettingPassword && (
            <div className="space-y-3.5 rounded-2xl border border-orange-100 bg-orange-50/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink-800">
                <Building2 className="h-4 w-4 text-pooja-700" />
                {t('farmDetailsBox')}
              </div>
              <label className="block text-sm font-medium text-ink-700">
                {t('farmNameLabel')}
                <input
                  required
                  minLength={2}
                  value={farmName}
                  onChange={event => setFarmName(event.target.value)}
                  placeholder={t('farmNamePlaceholder')}
                  className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-pooja-500 focus:ring-2 focus:ring-pooja-500/15"
                />
              </label>
              <label className="block text-sm font-medium text-ink-700">
                {t('locationLabel')}
                <input
                  required
                  value={farmLocation}
                  onChange={event => setFarmLocation(event.target.value)}
                  placeholder={t('locationPlaceholder')}
                  className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-pooja-500 focus:ring-2 focus:ring-pooja-500/15"
                />
              </label>
              <label className="block text-sm font-medium text-ink-700">
                {t('farmPhoneLabel')}
                <input
                  required
                  type="tel"
                  value={farmPhone}
                  onChange={event => setFarmPhone(event.target.value)}
                  placeholder={t('farmPhonePlaceholder')}
                  className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-pooja-500 focus:ring-2 focus:ring-pooja-500/15"
                />
              </label>
            </div>
          )}

          {!isRecoveryMode && (
            <label className="block text-sm font-medium text-ink-700">
              {isCreatingAccount ? t('emailLabel') : t('emailOrUsernameLabel')}
              <input
                autoComplete="username"
                type={isCreatingAccount ? 'email' : 'text'}
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm outline-none transition focus:border-pooja-500 focus:ring-2 focus:ring-pooja-500/15"
              />
            </label>
          )}

          {isCreatingAccount && !isRecoveryMode && !isResettingPassword && (
            <label className="block text-sm font-medium text-ink-700">
              {t('yourNameLabel')}
              <input
                autoComplete="name"
                type="text"
                required
                value={fullName}
                onChange={event => setFullName(event.target.value)}
                placeholder={t('yourNamePlaceholder')}
                className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm outline-none transition focus:border-pooja-500 focus:ring-2 focus:ring-pooja-500/15"
              />
            </label>
          )}

          {!isResettingPassword && (
            <label className="block text-sm font-medium text-ink-700">
              {isRecoveryMode ? t('newPasswordLabel') : t('passwordLabel')}
              <input
                autoComplete={isRecoveryMode ? 'new-password' : 'current-password'}
                type="password"
                minLength={6}
                required={!isResettingPassword}
                value={password}
                onChange={event => setPassword(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm outline-none transition focus:border-pooja-500 focus:ring-2 focus:ring-pooja-500/15"
              />
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {notice}
            </p>
          )}

          <button type="submit" disabled={isLoading} className="btn-primary min-h-12 w-full rounded-xl shadow-sm disabled:opacity-60">
            {isLoading
              ? t('pleaseWait')
              : isRecoveryMode
              ? t('updatePasswordBtn')
              : isResettingPassword
              ? t('sendResetBtn')
              : isCreatingAccount
              ? t('createFarmBtn')
              : t('loginBtn')}
          </button>
        </form>

        {!isRecoveryMode && !isResettingPassword && !isCreatingAccount && (
          <button
            type="button"
            onClick={() => {
              setIsResettingPassword(true);
              setError('');
              setNotice('');
            }}
            className="mt-4 w-full text-center text-sm font-semibold text-pooja-700 hover:text-pooja-800"
          >
            {t('forgotPassword')}
          </button>
        )}

        {!isRecoveryMode && (
          <button
            type="button"
            onClick={() => {
              if (isResettingPassword) setIsResettingPassword(false);
              else setIsCreatingAccount(value => !value);
              setError('');
              setNotice('');
            }}
            className="mt-4 w-full text-center text-sm font-semibold text-pooja-700 hover:text-pooja-800"
          >
            {isResettingPassword
              ? t('backToLogin')
              : isCreatingAccount
              ? t('alreadyHaveAccount')
              : t('registerFarmLink')}
          </button>
        )}

      </section>
    </main>
  );
};
