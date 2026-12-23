"use client";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";

const T = (adId, type) =>
  fetch("/api/ads/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adId, type }),
  }).catch(() => {});

function toEmbedUrl(raw) {
  const s = String(raw || "").trim();
  const yt = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0`;
  const gd = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]+)/);
  if (gd) return `https://drive.google.com/file/d/${gd[1]}/preview`;
  const ok = s.match(/ok\.ru\/video\/(\d+)/);
  if (ok) return `https://ok.ru/videoembed/${ok[1]}`;
  const dm = s.match(/dailymotion\.com\/video\/([A-Za-z0-9]+)/);
  if (dm) return `https://www.dailymotion.com/embed/video/${dm[1]}`;
  return "";
}

export default function Player({ ep, animeId, src, poster, hq, canHQ, canDl, startAt, prev, next, ad }) {
  const v = useRef(), last = useRef(0), hls = useRef();
  const embedUrl = toEmbedUrl(src);
  const isHls = !embedUrl && /\.m3u8(\?|$)/.test(src || "");
  const [q, setQ] = useState("n"), [err, setErr] = useState(false), [auto, setAuto] = useState(true), [pre, setPre] = useState(false), [n, setN] = useState(5);

  useEffect(() => {
    if (ad && !sessionStorage.getItem("ad_" + animeId)) {
      setPre(true);
      T(ad.id, "view");
    }
  }, []);
  useEffect(() => {
    if (!pre) return;
    const t = setInterval(() => setN((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [pre]);
  useEffect(() => {
    if (embedUrl) return;
    const el = v.current;
    if (!el) return;
    const m = () => {
      if (startAt > 5 && startAt < el.duration - 5) el.currentTime = startAt;
    };
    el.addEventListener("loadedmetadata", m, { once: true });
  }, [embedUrl]);
  useEffect(() => {
    if (!isHls) return;
    const el = v.current;
    if (!el) return;
    if (el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = src;
      return;
    }
    let dead = false;
    import("hls.js").then(({ default: Hls }) => {
      if (dead) return;
      if (!Hls.isSupported()) return setErr(true);
      const h = new Hls();
      hls.current = h;
      h.loadSource(src);
      h.attachMedia(el);
      h.on(Hls.Events.ERROR, (_e, d) => {
        if (d.fatal) setErr(true);
      });
    });
    return () => {
      dead = true;
      hls.current?.destroy();
    };
  }, [src, isHls]);

  const skip = () => {
    sessionStorage.setItem("ad_" + animeId, "1");
    setPre(false);
  };

  function save() {
    const el = v.current;
    if (!el || !el.duration || Date.now() - last.current < 5000) return;
    last.current = Date.now();
    fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ episodeId: ep, time: el.currentTime, duration: el.duration }),
    });
  }

  function quality(e) {
    const val = e.target.value;
    if (val === "h" && !canHQ) return (location.href = "/premium");
    const el = v.current, t = el.currentTime, play = !el.paused;
    setQ(val);
    el.src = val === "h" ? hq : src;
    el.addEventListener(
      "loadedmetadata",
      () => {
        el.currentTime = t;
        if (play) el.play();
      },
      { once: true }
    );
  }

  async function download() {
    const b = await (await fetch(src)).blob(),
      a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "scarf-episode.mp4";
    a.click();
  }

  return (
    <div className="box">
      {pre && (
        <div style={{ textAlign: "center" }}>
          <span className="hint">إعلان</span>
          <div style={{ cursor: "pointer" }} onClick={() => { T(ad.id, "click"); window.open(ad.url, "_blank", "noopener"); }}>
            {ad.img && <img src={ad.img} alt="" style={{ width: "100%", maxHeight: 320, objectFit: "cover", borderRadius: 12 }} />}
            <h3>{ad.title}</h3>
          </div>
          <div className="row" style={{ justifyContent: "center" }}>
            <button className="btn p" disabled={n > 0} onClick={skip}>
              {n > 0 ? `تخطي بعد ${n}` : "تخطي والمشاهدة"}
            </button>
            <Link className="btn g" href="/premium">إزالة الإعلانات</Link>
          </div>
        </div>
      )}

      {embedUrl ? (
        <div style={{ position: "relative", width: "100%", paddingTop: "56.25%", borderRadius: 12, overflow: "hidden", background: "#000", display: pre ? "none" : "block" }}>
          <iframe
            src={embedUrl}
            title="Scarf Player"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          />
        </div>
      ) : (
        <video
          ref={v}
          src={isHls ? undefined : src}
          poster={poster || undefined}
          controls
          playsInline
          preload="metadata"
          style={{ display: pre ? "none" : "block" }}
          onTimeUpdate={save}
          onError={() => setErr(true)}
          onEnded={() => auto && next && (location.href = "/watch/" + next)}
        />
      )}

      {err && !embedUrl && (
        <p style={{ color: "#ff8a8a" }}>تعذر تحميل الفيديو. تأكد أن الرابط مباشر ويعمل أو جرّب لاحقًا.</p>
      )}

      <div className="row">
        {prev && <Link className="btn g s" href={"/watch/" + prev}>السابقة</Link>}
        {next && <Link className="btn g s" href={"/watch/" + next}>التالية</Link>}
        {!embedUrl && (
          <>
            <select onChange={(e) => (v.current.playbackRate = +e.target.value)} defaultValue="1">
              {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                <option key={r} value={r}>{r}x</option>
              ))}
            </select>
            {hq && !isHls && (
              <select value={q} onChange={quality}>
                <option value="n">جودة عادية</option>
                <option value="h">{canHQ ? "1080p / 4K" : "🔒 1080p / 4K (Plus)"}</option>
              </select>
            )}
            <button className="btn g s" onClick={() => (v.current.currentTime += 85)}>
              تخطي المقدمة +85ث
            </button>
            {!isHls &&
              (canDl ? (
                <button className="btn g s" onClick={download}>⬇ تحميل</button>
              ) : (
                <Link className="btn g s" href="/premium">🔒 تحميل (Max)</Link>
              ))}
            <label className="hint">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> تشغيل التالية تلقائيًا
            </label>
          </>
        )}
      </div>
    </div>
  );
}
