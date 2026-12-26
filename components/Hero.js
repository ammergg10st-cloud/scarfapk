"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { playCuteSound } from "@/lib/cute-sound";
import { useLang } from "./LangProvider";

export default function Hero({ firstAnimeId }) {
  const { t } = useLang();
  const ref = useRef(null);
  const [fx, setFx] = useState(null);

  function onMove(e) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * -14;
    const y = ((e.clientY - r.top) / r.height - 0.5) * -10;
    el.style.setProperty("--tx", `${x.toFixed(1)}px`);
    el.style.setProperty("--ty", `${y.toFixed(1)}px`);
  }

  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--tx", "0px");
    el.style.setProperty("--ty", "0px");
  }

  function onLogoTap() {
    const name = playCuteSound();
    if (name) {
      const id = Date.now();
      setFx({ id, name });
      setTimeout(() => setFx((cur) => (cur?.id === id ? null : cur)), 950);
    }
  }

  const preventSelect = (e) => e.preventDefault();

  return (
    <section className="hero" ref={ref} onMouseMove={onMove} onMouseLeave={onLeave}>
      <div className="hc">
        <div
          className="no-sel"
          style={{ position: "relative", display: "inline-flex", justifyContent: "center" }}
          onMouseDown={preventSelect}
          onDragStart={preventSelect}
          onContextMenu={preventSelect}
        >
          <img
            className="wm no-sel"
            src="/wordmark.png"
            alt="Scarf"
            draggable={false}
            style={{ cursor: "pointer" }}
            onMouseDown={preventSelect}
            onDragStart={preventSelect}
            onContextMenu={preventSelect}
            onClick={onLogoTap}
            title="اضغط عليّ! ✨"
          />
          {fx && (
            <span key={fx.id} className="s-sound-tag no-sel" style={{ bottom: -16, fontSize: 12 }}>
              {fx.name}
            </span>
          )}
        </div>
        <h1 className="no-sel">Anime Dubbing Studio</h1>
        <span className="no-sel">{t.slogan}</span>
        <div className="cta">
          <Link className="btn p" href={firstAnimeId ? `/anime/${firstAnimeId}` : "/?sort=latest"}>
            {t.startWatching}
          </Link>
          <button
            type="button"
            className="btn c"
            onClick={() => window.dispatchEvent(new CustomEvent("scarf-open-roulette"))}
          >
            🎲 {t.roulette}
          </button>
          <Link className="btn g" href="/favorites">
            {t.myList}
          </Link>
        </div>
      </div>
    </section>
  );
}
