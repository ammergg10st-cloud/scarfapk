"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { chunkItems, shuffleItems } from "@/lib/related.mjs";

function emitPosterTint(cover) {
  if (!cover || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("scarf-poster-tint", { detail: { src: cover } }));
}

export default function PosterRail({
  items = [],
  lang = "ar",
  autoShuffle = true,
  tintPage = false,
  rowsOf = 0,
  emptyText = "",
}) {
  const [list, setList] = useState(items);
  const [dragging, setDragging] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const trackRef = useRef(null);
  const lastTintRef = useRef("");
  const lastTintAtRef = useRef(0);
  const dragStateRef = useRef({ active: false, pointerId: null, startX: 0, startScroll: 0, moved: false });
  const didShuffleRef = useRef(false);

  // Sync incoming items and auto-shuffle once on client mount so even cached navigations feel fresh
  useEffect(() => {
    if (autoShuffle && !didShuffleRef.current && items.length > 1) {
      didShuffleRef.current = true;
      setList(shuffleItems(items));
    } else {
      setList(items);
    }
  }, [items, autoShuffle]);

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    const max = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(max > 8 && el.scrollLeft < max - 8);
  }, []);

  useEffect(() => {
    updateEdges();
    const el = trackRef.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateEdges) : null;
    ro?.observe(el);
    window.addEventListener("resize", updateEdges);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateEdges);
    };
  }, [list.length, updateEdges]);

  const sendTint = useCallback(
    (cover, force = false) => {
      if (!tintPage || !cover) return;
      const now = Date.now();
      if (!force && (cover === lastTintRef.current || now - lastTintAtRef.current < 650)) return;
      lastTintRef.current = cover;
      lastTintAtRef.current = now;
      emitPosterTint(cover);
    },
    [tintPage]
  );

  // Update ambient background color softly when scrolling across posters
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

  // Smooth mouse drag-to-scroll on desktop (touch devices use native smooth momentum scroll)
  function onPointerDown(e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
  }

  function onPointerMove(e) {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    if (!st.moved && Math.abs(dx) > 6) {
      st.moved = true;
      setDragging(true);
      try {
        trackRef.current?.setPointerCapture?.(e.pointerId);
      } catch {}
    }
    const el = trackRef.current;
    if (el && st.moved) {
      el.scrollLeft = st.startScroll - dx;
    }
  }

  function onPointerUp(e) {
    const st = dragStateRef.current;
    if (!st.active) return;
    const wasMoved = st.moved;
    st.active = false;
    setDragging(false);
    if (wasMoved) {
      try {
        trackRef.current?.releasePointerCapture?.(e.pointerId);
      } catch {}
      setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 80);
    }
  }

  function scrollStep(dir) {
    const el = trackRef.current;
    if (!el) return;
    const delta = Math.max(240, Math.round(el.clientWidth * 0.78)) * dir;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }

  if (!list.length) {
    return emptyText ? <p className="hint">{emptyText}</p> : null;
  }

  const renderCard = (item) => {
    const parts = Number(item.partsCount || 0);
    return (
      <Link
        key={item.key || item.id}
        href={item.href}
        dir={lang === "en" ? "ltr" : "rtl"}
        className="card poster-rail-item no-sel"
        data-poster-cover={item.cover || ""}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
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
  };

  if (rowsOf > 0) {
    const rows = chunkItems(list, rowsOf);
    return (
      <div className="poster-rail-stack">
        {rows.map((row, idx) => (
          <div key={idx} className="poster-row-six" dir={lang === "en" ? "ltr" : "rtl"}>
            {row.map(renderCard)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="poster-rail-wrap" dir="ltr">
      {canPrev && (
        <button
          type="button"
          className="poster-rail-edge prev"
          onClick={() => scrollStep(-1)}
          aria-label="Scroll left"
        >
          ‹
        </button>
      )}
      {canNext && (
        <button
          type="button"
          className="poster-rail-edge next"
          onClick={() => scrollStep(1)}
          aria-label="Scroll right"
        >
          ›
        </button>
      )}

      <div
        ref={trackRef}
        dir="ltr"
        className={`poster-rail-track${dragging ? " is-dragging" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDragStart={(e) => e.preventDefault()}
        onScroll={() => {
          updateEdges();
          syncTintFromCenter();
        }}
      >
        {list.map(renderCard)}
      </div>
    </div>
  );
}
