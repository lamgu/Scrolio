"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_COOKIE_NAME,
  UI_TEXT,
  normalizeLanguage,
  pickText,
  type AppLanguage,
  type UiTextBundle,
} from "@/lib/i18n";

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: UiTextBundle;
  tr: (idText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: DEFAULT_LANGUAGE,
  setLang: () => {},
  t: UI_TEXT[DEFAULT_LANGUAGE],
  tr: (idText) => idText,
});

function writeLanguageCookie(lang: AppLanguage) {
  if (typeof document === "undefined") return;
  document.cookie = `${LANGUAGE_COOKIE_NAME}=${lang}; path=/; max-age=${
    60 * 60 * 24 * 365
  }; SameSite=Lax`;
}

export function LanguageProvider({
  initialLang = DEFAULT_LANGUAGE,
  children,
}: {
  initialLang?: AppLanguage;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<AppLanguage>(() =>
    normalizeLanguage(initialLang)
  );

  // Sync if server layout passes an updated initialLang after router.refresh()
  useEffect(() => {
    setLangState(normalizeLanguage(initialLang));
  }, [initialLang]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    const normalized = normalizeLanguage(next);
    setLangState(normalized);
    writeLanguageCookie(normalized);
    if (typeof document !== "undefined") {
      document.documentElement.lang = normalized;
    }
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: UI_TEXT[lang],
      tr: (idText: string, enText: string) => pickText(lang, idText, enText),
    }),
    [lang, setLang]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
