"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "./LangProvider";

export default function RandomAnimeModal({ open, onClose }) {
  const { lang } = useLang();
  const [mounted, setMounted] = useState(false);
  const [pool, setPool] = useState([]);
  const [loading, setLoading] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState("");
  const timerRef = useRef(null);

  useEffect(() => {
    setMounted(true);
    return () => clearInterval(timerRef.current);
  }, []);

  const spinFromPool = (items, avoidId = "") => {
    if (!items?.length) return;
    clearInterval(timerRef.current);
    setSpinning(true);
    let ticks = 0;
    const totalTicks = items.length === 1 ? 1 : 14;
    const candidates = items.length > 1 && avoidId ? items.filter((x) => x.id !== avoidId) : items;
    const finalPick = candidates[Math.floor(Math.random() * candidates.length)] || items[0];

    timerRef.current = setInterval(() => {
      ticks++;
      if (ticks >= totalTicks) {
        clearInterval(timerRef.current);
        setPicked(finalPick);
        setSpinning(false);
      } else {
        setPicked(items[Math.floor(Math.random() * items.length)]);
      }
    }, 85);
  };

  useEffect(() => {
    if (!open) {
      clearInterval(timerRef.current);
      return;
    }
    setError("");
    if (pool.length) {
      spinFromPool(pool, picked?.id);
      return;
    }
    setLoading(true);
    fetch("/api/random", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        const list = Array.isArray(j?.items) ? j.items : [];
        if (!list.length) {
          setError(lang === "en" ? "No anime available yet." : "لا توجد أنميات متاحة حاليًا.");
          return;
        }
        setPool(list);
        spinFromPool(list);
      })
      .catch(() => setError(lang === "en" ? "Failed to load anime." : "تعذر جلب قائمة الأنمي."))
      .finally(() => setLoading(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="roulette-bg" role="dialog" aria-modal="true" aria-label="رشحلي أنمي" onClick={onClose}>
      <div className={"roulette-card" + (spinning ? " spinning" : "")} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="roulette-close" onClick={onClose} aria-label="إغلاق">
          ✕
        </button>
        <div className="roulette-head">
          <span className="roulette-dice" aria-hidden="true">🎲</span>
          <h3>{lang === "en" ? "Anime Roulette" : "رشّحلي أنمي عشوائي"}</h3>
        </div>

        {loading ? (
          <div className="roulette-empty">
            <span className="hint">{lang === "en" ? "Loading anime list…" : "جاري تجهيز الأنميات…"}</span>
          </div>
        ) : error ? (
          <div className="roulette-empty">
            <span style={{ color: "#ff9eb0" }}>{error}</span>
          </div>
        ) : picked ? (
          <div className="roulette-body">
            <div className={"roulette-poster" + (spinning ? " blur" : "")}>
              {picked.cover ? (
                <img src={picked.cover} alt={picked.title} />
              ) : (
                <span style={{ fontSize: 48 }}>🧣</span>
              )}
              {picked.rating > 0 && !spinning && (
                <span className="roulette-rate">★ {picked.rating}</span>
              )}
            </div>
            <div className="roulette-info">
              <div className="row" style={{ margin: 0, gap: 6, justifyContent: "center" }}>
                <span className="tag ok" style={{ fontSize: 11 }}>{picked.category?.split(",")[0]}</span>
                <span className="tag gold" style={{ fontSize: 11 }}>{picked.status}</span>
                {picked.year && <span className="chip" style={{ fontSize: 11 }}>{picked.year}</span>}
              </div>
              <h2 className="roulette-title">{picked.title}</h2>
              {picked.description && !spinning && (
                <p className="hint roulette-desc">{picked.description}{picked.description.length >= 138 ? "…" : ""}</p>
              )}
              <span className="hint" style={{ fontSize: 12 }}>
                {picked.type === "movie"
                  ? lang === "en" ? "Movie" : "فيلم أنمي"
                  : lang === "en" ? `${picked.epCount} episodes` : `${picked.epCount} حلقة`}
                {picked.favCount > 0 ? ` • ♥ ${picked.favCount}` : ""}
              </span>
            </div>
          </div>
        ) : null}

        <div className="roulette-actions">
          <Link
            href={picked ? `/anime/${picked.id}` : "/"}
            className={"btn p" + (!picked || spinning ? " disabled" : "")}
            style={{ flex: 1, pointerEvents: !picked || spinning ? "none" : "auto", opacity: !picked || spinning ? 0.6 : 1 }}
            onClick={onClose}
          >
            {lang === "en" ? "▶ Watch Now" : "▶ شاهد الآن"}
          </Link>
          <button
            type="button"
            className="btn c"
            disabled={loading || spinning || pool.length < 2}
            onClick={() => spinFromPool(pool, picked?.id)}
          >
            {spinning
              ? lang === "en" ? "Spinning…" : "جاري الاختيار…"
              : lang === "en" ? "🎲 Spin Again" : "🎲 لف تاني"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
