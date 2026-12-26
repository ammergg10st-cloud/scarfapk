"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { playBackSound } from "@/lib/cute-sound";
import { useLang } from "./LangProvider";

export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang } = useLang();
  const [pop, setPop] = useState(0);

  // Hide only on the Home root
  if (!pathname || pathname === "/") return null;

  function goBack() {
    playBackSound();
    setPop((n) => n + 1);
    setTimeout(() => {
      try {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
        } else {
          router.push("/");
        }
      } catch {
        router.push("/");
      }
    }, 95);
  }

  return (
    <div className="back-bar no-sel">
      <button
        type="button"
        className={"back-pill no-sel" + (pop > 0 ? " is-pop" : "")}
        onClick={goBack}
        aria-label={lang === "en" ? "Go back" : "الرجوع للصفحة السابقة"}
        title={lang === "en" ? "Back" : "رجوع للصفحة السابقة"}
      >
        <span className="back-pill-glow" aria-hidden="true" />
        <span className="back-pill-ic" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </span>
        <span className="back-pill-tx">{lang === "en" ? "Back" : "رجوع"}</span>
        {pop > 0 && <span key={pop} className="back-pill-wave" aria-hidden="true" />}
      </button>
    </div>
  );
}
