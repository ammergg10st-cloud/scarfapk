"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "./LangProvider";
import { workMediaBadge } from "@/lib/works.mjs";

export default function GlobalSearchModal({ open, onClose }) {
  const { lang } = useLang();
  const [mounted, setMounted] = useState(false);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState({ anime: [], manga: [], users: [], works: [], tracks: [] });
  const inputRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (!term) {
      setRes({ anime: [], manga: [], users: [], works: [], tracks: [] });
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal, cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          if (j && !j.error) {
            setRes({
              anime: Array.isArray(j.anime) ? j.anime : [],
              manga: Array.isArray(j.manga) ? j.manga : [],
              users: Array.isArray(j.users) ? j.users : [],
              works: Array.isArray(j.works) ? j.works : [],
              tracks: Array.isArray(j.tracks) ? j.tracks : [],
            });
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, open]);

  if (!mounted || !open) return null;

  const hasAny =
    res.anime.length || res.manga.length || res.users.length || res.works.length || res.tracks.length;

  return createPortal(
    <div className="gsearch-bg" role="dialog" aria-modal="true" aria-label="بحث سريع" onClick={onClose}>
      <div className="gsearch-card" onClick={(e) => e.stopPropagation()}>
        <div className="gsearch-head">
          <span aria-hidden="true" style={{ fontSize: 18 }}>🔍</span>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={lang === "en" ? "Search anime, manga, music, creators…" : "ابحث في الأنمي، المانجا، الموسيقى، الأعضاء والأعمال…"}
          />
          <button type="button" className="deco-icon-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>

        <div className="gsearch-body">
          {!q.trim() ? (
            <div className="gsearch-tips">
              <p className="hint" style={{ margin: "0 0 10px", textAlign: "center" }}>
                {lang === "en" ? "Quick jump to any section:" : "اختصارات سريعة:"}
              </p>
              <div className="row" style={{ margin: 0, justifyContent: "center", gap: 8 }}>
                <Link href="/quiz" className="btn g s" onClick={onClose}>🧠 تحدّي الأنمي</Link>
                <Link href="/versus" className="btn g s" onClick={onClose}>⚔️ صراع الأنمي</Link>
                <Link href="/personality" className="btn g s" onClick={onClose}>🔮 اختبار الشخصية</Link>
                <Link href="/requests" className="btn g s" onClick={onClose}>🗳️ طلبات الدبلجة</Link>
                <Link href="/schedule" className="btn g s" onClick={onClose}>📅 جدول البث</Link>
                <Link href="/leaderboard" className="btn g s" onClick={onClose}>🏆 المتصدرون</Link>
                <Link href="/members" className="btn g s" onClick={onClose}>👥 الأعضاء</Link>
                <Link href="/members?tab=works" className="btn g s" onClick={onClose}>🎨 أعمال المبدعين</Link>
                <Link href="/manga" className="btn g s" onClick={onClose}>📚 المانجا</Link>
                <Link href="/music" className="btn g s" onClick={onClose}>🎵 الموسيقى</Link>
                <Link href="/events" className="btn g s" onClick={onClose}>🎉 الأحداث</Link>
              </div>
            </div>
          ) : loading ? (
            <p className="hint" style={{ textAlign: "center", margin: 16 }}>
              {lang === "en" ? "Searching…" : "جاري البحث…"}
            </p>
          ) : !hasAny ? (
            <p className="hint" style={{ textAlign: "center", margin: 16 }}>
              {lang === "en" ? "No matching results." : "لا توجد نتائج مطابقة."}
            </p>
          ) : (
            <div className="gsearch-groups">
              {res.anime.length > 0 && (
                <div>
                  <h4>📺 {lang === "en" ? "Anime" : "الأنمي"}</h4>
                  {res.anime.map((a) => (
                    <Link key={a.id} href={`/anime/${a.id}`} className="gsearch-row" onClick={onClose}>
                      <span className="gsearch-thumb">
                        {a.cover ? <img src={a.cover} alt="" /> : "🧣"}
                      </span>
                      <span className="gsearch-meta">
                        <b>{a.title}</b>
                        <small>{a.category} • {a.status}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {res.manga.length > 0 && (
                <div>
                  <h4>📚 {lang === "en" ? "Manga" : "المانجا"}</h4>
                  {res.manga.map((m) => (
                    <Link key={m.id} href={`/manga/${m.id}`} className="gsearch-row" onClick={onClose}>
                      <span className="gsearch-thumb">
                        {m.cover ? <img src={m.cover} alt="" /> : "📚"}
                      </span>
                      <span className="gsearch-meta">
                        <b>{m.title}</b>
                        <small>{m.category} • {m.status}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {res.tracks.length > 0 && (
                <div>
                  <h4>🎵 {lang === "en" ? "Music" : "الموسيقى"}</h4>
                  {res.tracks.map((tr) => (
                    <Link key={tr.id} href={`/music/${tr.id}`} className="gsearch-row" onClick={onClose}>
                      <span className="gsearch-thumb">
                        {tr.cover ? <img src={tr.cover} alt="" /> : "♪"}
                      </span>
                      <span className="gsearch-meta">
                        <b>{tr.title}</b>
                        <small>{tr.artist || tr.album || "Scarf Music"}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {res.works.length > 0 && (
                <div>
                  <h4>🎨 {lang === "en" ? "Creator Works" : "أعمال الأعضاء"}</h4>
                  {res.works.map((w) => {
                    const b = workMediaBadge(w);
                    return (
                      <Link key={w.id} href={`/work/${w.id}`} className="gsearch-row" onClick={onClose}>
                        <span className="gsearch-thumb">
                          {w.image ? <img src={w.image} alt="" /> : b?.icon || "🎨"}
                        </span>
                        <span className="gsearch-meta">
                          <b>{w.title}</b>
                          <small>{w.kind} • {w.user?.name}</small>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {res.users.length > 0 && (
                <div>
                  <h4>👥 {lang === "en" ? "Members" : "الأعضاء"}</h4>
                  {res.users.map((u) => (
                    <Link key={u.id} href={`/u/${u.id}`} className="gsearch-row" onClick={onClose}>
                      <span className="gsearch-thumb round">
                        {u.photo ? <img src={u.photo} alt="" /> : (u.name || "S")[0].toUpperCase()}
                      </span>
                      <span className="gsearch-meta">
                        <b>{u.name} {u.tier ? "👑" : ""}</b>
                        <small>{u.adminTitle || (lang === "en" ? "Member" : "عضو")}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="gsearch-foot">
          <span className="hint" style={{ fontSize: 11 }}>
            {lang === "en" ? "Tip: Press Ctrl + K anytime • Esc to close" : "تلميح: اضغط Ctrl + K في أي وقت للبحث السريع • Esc للإغلاق"}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
