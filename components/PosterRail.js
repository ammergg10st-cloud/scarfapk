"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { shuffleItems } from "@/lib/related.mjs";

function emitPosterTint(cover) {
  if (!cover || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("scarf-poster-tint", { detail: { src: cover } }));
}

export default function PosterRail({
  items = [],
  lang = "ar",
  autoScroll = true,
  speed = 28,
  tintPage = false,
  showControls = true,
  emptyText = "",
  speedFactor = 1,
}) {
  const [list, setList] = useState(items);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const trackRef = useRef(null);
  const floatScrollRef = useRef(0);
  const dirRef = useRef(1);
  const lastTintRef = useRef("");
  const lastTintAtRef = useRef(0);
  const dragStateRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const touchPauseUntilRef = useRef(0);

  useEffect(() => {
    setList(items);
  }, [items]);

  const sendTint = useCallback((cover, force = false) => {
    if (!tintPage || !cover) return;
    const now = Date.now();
    if (!force && (cover === lastTintRef.current || now - lastTintAtRef.current < 900)) return;
    lastTintRef.current = cover;
    lastTintAtRef.current = now;
    emitPosterTint(cover);
  }, [tintPage]);

  // Update background tint softly when the user scrolls horizontally on mobile or desktop
  const syncTintFromCenter = useCallback(() => {
    if (!tintPage) return;
    const el = trackRef.current;
    if (!el || !list.length) return;
    const rect = el.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    let best = null;
    let bestDist = Infinity;
    const nodes = el.querySelectorAll("[data-poster-cover]");
    for (const node of nodes) {
      const cov = node.getAttribute("data-poster-cover");
      if (!cov) continue;
      const r = node.getBoundingClientRect();
      const mid = r.left + r.width / 2;
      const d = Math.abs(mid - center);
      if (d < bestDist) {
        bestDist = d;
        best = cov;
      }
    }
    if (best) sendTint(best);
  }, [tintPage, list.length, sendTint]);

  // Gentle smooth horizontal auto-motion (pauses on hover, drag, touch, hidden tab, reduced motion)
  useEffect(() => {
    if (!autoScroll || paused || hovering || dragging || list.length < 2) return;
    if (typeof window === "undefined") return;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return;

    const el = trackRef.current;
    if (!el) return;

    let rafId = 0;
    let lastTs = performance.now();
    floatScrollRef.current = el.scrollLeft;

    const tick = (ts) => {
      const dt = Math.min(64, Math.max(0, ts - lastTs)) / 1000;
      lastTs = ts;

      const max = el.scrollWidth - el.clientWidth;
      if (max > 12 && document.visibilityState === "visible" && Date.now() > touchPauseUntilRef.current) {
        floatScrollRef.current += dirRef.current * speed * speedFactor * dt;
        if (floatScrollRef.current >= max - 1) {
          floatScrollRef.current = max - 1;
          dirRef.current = -1;
        } else if (floatScrollRef.current <= 0) {
          floatScrollRef.current = 0;
          dirRef.current = 1;
        }
        el.scrollLeft = floatScrollRef.current;
      } else {
        floatScrollRef.current = el.scrollLeft;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoScroll, paused, hovering, dragging, list.length, speed, speedFactor]);

  // Mouse drag-to-scroll for desktop convenience
  function onPointerDown(e) {
    if (e.pointerType === "touch") {
      touchPauseUntilRef.current = Date.now() + 3500;
      return;
    }
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = { active: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
    setDragging(true);
  }

  function onPointerMove(e) {
    const st = dragStateRef.current;
    if (!st.active) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 6) st.moved = true;
    const el = trackRef.current;
    if (el && st.moved) {
      el.scrollLeft = st.startScroll - dx;
      floatScrollRef.current = el.scrollLeft;
    }
  }

  function onPointerUp() {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setDragging(false);
    // Keep click suppression just long enough for the trailing click event
    if (dragStateRef.current.moved) {
      setTimeout(() => { dragStateRef.current.moved = false; }, 80);
    }
  }

  function scrollStep(dir) {
    const el = trackRef.current;
    if (!el) return;
    touchPauseUntilRef.current = Date.now() + 3500;
    const delta = Math.max(240, Math.round(el.clientWidth * 0.72)) * dir;
    el.scrollBy({ left: delta, behavior: "smooth" });
    setTimeout(() => {
      floatScrollRef.current = el.scrollLeft;
      syncTintFromCenter();
    }, 380);
  }

  function reshuffle() {
    if (list.length < 2) return;
    setShuffling(true);
    const next = shuffleItems(list);
    setList(next);
    const el = trackRef.current;
    if (el) {
      el.scrollTo({ left: 0, behavior: "smooth" });
      floatScrollRef.current = 0;
      dirRef.current = 1;
    }
    const firstCover = next.find((x) => x.cover)?.cover;
    if (firstCover) sendTint(firstCover, true);
    setTimeout(() => setShuffling(false), 360);
  }

  if (!list.length) {
    return emptyText ? <p className="hint">{emptyText}</p> : null;
  }

  return (
    <div
      className="poster-rail-wrap"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => {
        setHovering(false);
        onPointerUp();
      }}
      onFocus={() => setHovering(true)}
      onBlur={() => setHovering(false)}
    >
      {showControls && list.length > 1 && (
        <div className="poster-rail-bar">
          <div className="poster-rail-actions">
            <button
              type="button"
              className="poster-rail-btn"
              onClick={reshuffle}
              title={lang === "en" ? "Shuffle order" : "ترتيب عشوائي"}
              aria-label={lang === "en" ? "Shuffle order" : "ترتيب عشوائي"}
            >
              <span className={shuffling ? "spin-once" : ""}>🔀</span>
              <span>{lang === "en" ? "Shuffle" : "عشوائي"}</span>
            </button>
            {autoScroll && (
              <button
                type="button"
                className={"poster-rail-btn" + (paused ? " is-paused" : "")}
                onClick={() => setPaused((v) => !v)}
                title={paused ? (lang === "en" ? "Resume glide" : "تشغيل الحركة") : (lang === "en" ? "Pause glide" : "إيقاف الحركة")}
                aria-label={paused ? "Play" : "Pause"}
              >
                {paused ? "▶" : "⏸"}
              </button>
            )}
          </div>
          <div className="poster-rail-arrows" dir="ltr">
            <button
              type="button"
              className="poster-rail-arrow"
              onClick={() => scrollStep(-1)}
              aria-label="Scroll left"
            >
              ‹
            </button>
            <button
              type="button"
              className="poster-rail-arrow"
              onClick={() => scrollStep(1)}
              aria-label="Scroll right"
            >
              ›
            </button>
          </div>
        </div>
      )}

      <div
        ref={trackRef}
        dir="ltr"
        className={`poster-rail-track${dragging ? " is-dragging" : ""}${shuffling ? " is-shuffling" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onScroll={() => {
          if (!hovering && !dragging && !paused && autoScroll) return;
          floatScrollRef.current = trackRef.current?.scrollLeft || 0;
          syncTintFromCenter();
        }}
        onTouchStart={() => { touchPauseUntilRef.current = Date.now() + 4500; }}
        onWheel={() => { touchPauseUntilRef.current = Date.now() + 3000; }}
      >
        {list.map((item) => {
          const parts = Number(item.partsCount || 0);
          return (
            <Link
              key={item.key || item.id}
              href={item.href}
              dir={lang === "en" ? "ltr" : "rtl"}
              className="card poster-rail-item"
              data-poster-cover={item.cover || ""}
              draggable={false}
              onClick={(e) => {
                if (dragStateRef.current.moved) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onMouseEnter={() => sendTint(item.cover, true)}
              onFocus={() => sendTint(item.cover, true)}
            >
              <div
                className="cov"
                style={item.cover ? { backgroundImage: `url("${String(item.cover).replace(/["\\]/g, "\\$&")}")` } : undefined}
              >
                {item.cover ? "" : item.icon || "🧣"}
                {parts > 1 && (
                  <span className="parts-badge">
                    {parts} {lang === "en" ? "Parts" : "أجزاء"}
                  </span>
                )}
                {item.badge && (
                  <span className="rail-badge">{item.badge}</span>
                )}
              </div>
              <div className="i">
                <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.title}
                </b>
                {item.sub && (
                  <span className="hint" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.sub}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
