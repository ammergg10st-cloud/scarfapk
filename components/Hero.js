"use client";
import Link from "next/link";
import { useRef } from "react";

export default function Hero({ firstAnimeId }) {
  const ref = useRef(null);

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

  return (
    <section className="hero" ref={ref} onMouseMove={onMove} onMouseLeave={onLeave}>
      <div className="hc">
        <img className="wm" src="/wordmark.png" alt="Scarf" />
        <h1>Anime Dubbing Studio</h1>
        <span>أصواتنا .. تحيي عالمك المفضل</span>
        <div className="cta">
          <Link className="btn p" href={firstAnimeId ? `/anime/${firstAnimeId}` : "/?sort=latest"}>
            ابدأ المشاهدة
          </Link>
          <Link className="btn g" href="/favorites">
            ♡ قائمتي
          </Link>
        </div>
      </div>
    </section>
  );
}
