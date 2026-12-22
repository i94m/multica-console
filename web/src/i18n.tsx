import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import en from "./i18n/en";

export type Lang = "en" | "cn";

const STORAGE_KEY = "multica-console-lang";
const EN: Record<string, string> = en;

let currentLang: Lang = "en";

export function getLang(): Lang {
  return currentLang;
}

/** Translate a Chinese source string to the active language. Falls back to the source when no translation exists. */
export function translate(text: string, vars?: Record<string, string | number>): string {
  let out: string;
  if (currentLang === "en") {
    out = EN[text] ?? text;
  } else {
    // In Chinese mode, localize product nouns that are written as "Agent" /
    // "Skill" / "Runtime" in the Chinese source strings.
    out = text
      .replace(/\s*Agents?\s*/g, "智能体")
      .replace(/\s*Skills?\s*/g, "技能")
      .replace(/([\u4e00-\u9fff])\s*Runtimes?\b/gi, "$1运行时")
      .replace(/\bRuntimes?\s*([\u4e00-\u9fff])/gi, "运行时$1")
      .replace(/\bRuntimes?\b/gi, "运行时")
      .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, "$1$2");
  }
  if (currentLang === "en" && out === text) {
    for (const key of Object.keys(EN)) {
      if (key.endsWith(": ") && text.startsWith(key)) {
        out = EN[key] + text.slice(key.length);
        break;
      }
    }
  }
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      out = out.split(`{${key}}`).join(String(value));
    }
  }
  return out;
}

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "cn") return saved;
  } catch {
    // ignore storage failures
  }
  return "en";
}

type I18nValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (text: string, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nValue>({
  lang: "en",
  setLang: () => {},
  t: translate,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const initial = detectLang();
    currentLang = initial;
    return initial;
  });

  useEffect(() => {
    currentLang = lang;
    document.documentElement.lang = lang === "cn" ? "zh-CN" : "en";
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage failures
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    currentLang = next;
    setLangState(next);
  }, []);

  const t = useCallback(
    (text: string, vars?: Record<string, string | number>) => {
      // Depend on `lang` so consumers re-render when the language changes.
      void lang;
      return translate(text, vars);
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
