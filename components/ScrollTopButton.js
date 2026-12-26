"use client";
import { useEffect, useState } from "react";

export default function ScrollTopButton() {
  const [show, setShow] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const h = (document.documentElement.scrollHeight - window.innerHeight) || 1;
      setShow(y > 380);
      setProgress(Math.min(100, Math.max(0, Math.round((y / h) * 100))));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!show) return null;

  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c - (progress / 100) * c;

  return (
    <button
      type="button"
      className="scroll-top-btn"
      aria-label="الرجوع للأعلى"
      title={`رجوع للأعلى (${progress}%)`}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="3" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="var(--cyan)"
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 22 22)"
        />
      </svg>
      <span className="scroll-top-ic">↑</span>
    </button>
  );
}
