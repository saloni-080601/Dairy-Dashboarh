import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Language, TranslationKey, translate } from '../lib/i18n';
import { savePreferredLanguageToAuth } from '../lib/supabase';

const STORAGE_KEY_LANG = 'dairyflow_language';
const STORAGE_KEY_LANG_CONFIRMED_PREFIX = 'dairyflow_language_confirmed:';
const STORAGE_KEY_USER_LANG_PREFIX = 'dairyflow_language_user:';

function isValidLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'hi';
}

function getStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_LANG);
    if (isValidLanguage(stored)) return stored;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

interface LanguageContextType {
  language: Language;
  needsLanguageSelection: boolean;
  setLanguage: (lang: Language, options?: { syncToAuth?: boolean; userId?: string | null }) => Promise<{ synced: boolean }>;
  confirmPostLoginLanguage: (lang: Language) => Promise<{ synced: boolean }>;
  syncLanguageForUser: (user: { id?: string; user_metadata?: Record<string, unknown> } | null, options?: { forcePromptIfUnset?: boolean }) => void;
  clearUserLanguageSession: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(getStoredLanguage);
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [needsLanguageSelection, setNeedsLanguageSelection] = useState(false);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const persistLocalLanguage = useCallback((lang: Language, userId?: string | null, confirmed = false) => {
    try {
      localStorage.setItem(STORAGE_KEY_LANG, lang);
      if (userId) {
        localStorage.setItem(`${STORAGE_KEY_USER_LANG_PREFIX}${userId}`, lang);
        if (confirmed) {
          localStorage.setItem(`${STORAGE_KEY_LANG_CONFIRMED_PREFIX}${userId}`, '1');
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLanguage = useCallback(async (
    lang: Language,
    options?: { syncToAuth?: boolean; userId?: string | null }
  ): Promise<{ synced: boolean }> => {
    const targetUserId = options?.userId ?? activeUserId;
    setLanguageState(lang);
    persistLocalLanguage(lang, targetUserId, true);

    if (options?.syncToAuth === false) {
      return { synced: true };
    }
    const result = await savePreferredLanguageToAuth(lang);
    return { synced: result.success };
  }, [activeUserId, persistLocalLanguage]);

  const confirmPostLoginLanguage = useCallback(async (lang: Language): Promise<{ synced: boolean }> => {
    setLanguageState(lang);
    persistLocalLanguage(lang, activeUserId, true);
    setNeedsLanguageSelection(false);
    const result = await savePreferredLanguageToAuth(lang);
    return { synced: result.success };
  }, [activeUserId, persistLocalLanguage]);

  const syncLanguageForUser = useCallback((
    user: { id?: string; user_metadata?: Record<string, unknown> } | null,
    options?: { forcePromptIfUnset?: boolean }
  ) => {
    if (!user?.id) {
      setActiveUserId(null);
      setNeedsLanguageSelection(false);
      return;
    }

    const userId = user.id;
    setActiveUserId(userId);

    const metadataLang = user.user_metadata?.preferred_language;
    let storedUserLang: string | null = null;
    let confirmedLocally = false;
    try {
      storedUserLang = localStorage.getItem(`${STORAGE_KEY_USER_LANG_PREFIX}${userId}`);
      confirmedLocally = localStorage.getItem(`${STORAGE_KEY_LANG_CONFIRMED_PREFIX}${userId}`) === '1';
    } catch {
      // ignore
    }

    if (isValidLanguage(metadataLang)) {
      setLanguageState(metadataLang);
      persistLocalLanguage(metadataLang, userId, true);
      setNeedsLanguageSelection(false);
      return;
    }

    if (confirmedLocally && isValidLanguage(storedUserLang)) {
      setLanguageState(storedUserLang);
      persistLocalLanguage(storedUserLang, userId, true);
      setNeedsLanguageSelection(false);
      return;
    }

    // No saved language preference yet for this user -> prompt right after login
    if (options?.forcePromptIfUnset !== false) {
      setNeedsLanguageSelection(true);
    }
  }, [persistLocalLanguage]);

  const clearUserLanguageSession = useCallback(() => {
    setActiveUserId(null);
    setNeedsLanguageSelection(false);
  }, []);

  const t = useCallback((key: TranslationKey, vars?: Record<string, string | number>) => {
    return translate(language, key, vars);
  }, [language]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        needsLanguageSelection,
        setLanguage,
        confirmPostLoginLanguage,
        syncLanguageForUser,
        clearUserLanguageSession,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider');
  return ctx;
}
