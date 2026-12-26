"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { DICT, normalizeLang } from "@/lib/i18n.mjs";

const LangCtx = createContext({
  lang: "ar",
  t: DICT.ar,
  setLang: () => {},
  toggleLang: () => {},
});

export const useLang = () => useContext(LangCtx);

export default function LangProvider({ initialLang = "ar", children }) {
  const [lang, setLangState] = useState(normalizeLang(initialLang));

  const applyLang = (next) => {
    const clean = normalizeLang(next);
    setLangState(clean);
    if (typeof document !== "undefined") {
      document.documentElement.lang = clean;
      document.documentElement.dir = clean === "en" ? "ltr" : "rtl";
      document.cookie = `scarf_lang=${clean}; path=/; max-age=31536000; SameSite=Lax`;
    }
    try {
      localStorage.setItem("scarf_lang", clean);
    } catch {}
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem("scarf_lang");
      if (stored && (stored === "ar" || stored === "en") && stored !== lang) {
        applyLang(stored);
      }
    } catch {}
  }, []);

  const setLang = (next) => {
    applyLang(next);
    // Refresh server components so SSR headings/labels switch cleanly too
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const toggleLang = () => setLang(lang === "en" ? "ar" : "en");

  return (
    <LangCtx.Provider value={{ lang, t: DICT[lang] || DICT.ar, setLang, toggleLang }}>
      {children}
    </LangCtx.Provider>
  );
}
