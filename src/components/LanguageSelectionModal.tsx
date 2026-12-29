import React, { useState } from 'react';
import { Check, Globe, Languages, Milk } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Language } from '../lib/i18n';

interface LanguageSelectionModalProps {
  onComplete?: () => void;
}

export const LanguageSelectionModal: React.FC<LanguageSelectionModalProps> = ({ onComplete }) => {
  const { language, setLanguage, confirmPostLoginLanguage, t } = useLanguage();
  const [selected, setSelected] = useState<Language>(language);
  const [isSaving, setIsSaving] = useState(false);

  const handleSelect = (lang: Language) => {
    setSelected(lang);
    // Live-preview the selected language immediately inside the modal
    void setLanguage(lang, { syncToAuth: false });
  };

  const handleContinue = async () => {
    setIsSaving(true);
    await confirmPostLoginLanguage(selected);
    setIsSaving(false);
    onComplete?.();
  };

  const options: { id: Language; native: string; name: string; desc: string; badge: string }[] = [
    {
      id: 'en',
      native: 'English',
      name: 'English',
      desc: 'Menus, forms, dashboard, reports & settings in English',
      badge: 'EN',
    },
    {
      id: 'hi',
      native: 'हिन्दी',
      name: 'Hindi',
      desc: 'मेनू, फॉर्म, डैशबोर्ड, रिपोर्ट और सेटिंग्स हिन्दी में',
      badge: 'हिं',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-orange-50/95 via-paper/95 to-amber-50/95 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-select-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-ink-200/80 bg-white shadow-2xl">
        {/* Top Accent Header */}
        <div className="bg-gradient-to-r from-pooja-600 to-pooja-700 px-6 py-6 text-white sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <Milk className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange-100">
                DairyFlow
              </p>
              <h2 id="language-select-title" className="text-xl font-bold tracking-tight sm:text-2xl">
                {t('langModalTitle')}
              </h2>
            </div>
          </div>
          <p className="mt-3 text-sm text-orange-50/95">{t('langModalSubtitle')}</p>
        </div>

        {/* Options */}
        <div className="space-y-3 p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map((opt) => {
              const isSelected = selected === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelect(opt.id)}
                  className={`group relative flex flex-col items-start rounded-2xl border-2 p-5 text-left transition-all ${
                    isSelected
                      ? 'border-pooja-600 bg-pooja-50/70 shadow-sm ring-4 ring-pooja-600/10'
                      : 'border-ink-200 bg-white hover:border-pooja-300 hover:bg-ink-50/60'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold transition ${
                        isSelected
                          ? 'bg-pooja-600 text-white'
                          : 'bg-ink-100 text-ink-600 group-hover:bg-pooja-100 group-hover:text-pooja-700'
                      }`}
                    >
                      {opt.badge}
                    </span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
                        isSelected
                          ? 'border-pooja-600 bg-pooja-600 text-white'
                          : 'border-ink-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                  </div>

                  <p className="mt-4 text-xl font-bold text-ink-900">{opt.native}</p>
                  <p className="text-xs font-semibold text-pooja-700">{opt.name}</p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-500">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-ink-50 px-3.5 py-2.5 text-xs text-ink-600">
            <Globe className="h-4 w-4 shrink-0 text-pooja-600" />
            <span>{t('langChangeLaterNote')}</span>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleContinue}
            className="btn-primary mt-2 min-h-12 w-full rounded-xl text-base font-semibold shadow-sm"
          >
            <Languages className="h-4 w-4" />
            {isSaving ? t('saving') : t('continueBtn')}
          </button>

          <p className="pt-1 text-center text-[11px] text-ink-400">{t('langModalHint')}</p>
        </div>
      </div>
    </div>
  );
};
