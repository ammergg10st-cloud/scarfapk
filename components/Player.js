"use client";
import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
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

export default function Player({ ep, animeId, src, poster, hq, canHQ, canDl, startAt, prev, next, ad, dlName = "scarf-episode.mp4" }) {
  const v = useRef(), last = useRef(0), hls = useRef();
  const embedUrl = toEmbedUrl(src);
  const isHls = !embedUrl && /\.m3u8(\?|$)/.test(src || "");
  const [q, setQ] = useState("n"), [err, setErr] = useState(false), [auto, setAuto] = useState(true), [pre, setPre] = useState(false), [n, setN] = useState(5);
  const [dlPct, setDlPct] = useState(null);
  const [dlErr, setDlErr] = useState("");
  const [showSubAd, setShowSubAd] = useState(false);
  const [lockedDl, setLockedDl] = useState(!canDl);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setLockedDl(!canDl);
  }, [canDl]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showSubAd) return;
    const onKey = (e) => {
      if (e.key === "Escape") setShowSubAd(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSubAd]);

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
    if (lockedDl) {
      setShowSubAd(true);
      return;
    }
    if (dlPct !== null) return;
    setDlErr("");

    try {
      const targetUrl = String(src || "");
      const isStream = targetUrl.startsWith("/api/episodes/stream/");
      const dlUrl = isStream
        ? `${targetUrl}${targetUrl.includes("?") ? "&" : "?"}download=1`
        : targetUrl;

      setDlPct(0);
      if (isStream) {
        const parts = [];
        let offset = 0;
        let total = 0;
        let mime = "video/mp4";

        while (true) {
          const r = await fetch(dlUrl, {
            headers: { Range: `bytes=${offset}-${offset + 2 * 1024 * 1024 - 1}` },
          });
          if (r.status === 401) {
            location.href = "/login";
            return;
          }
          if (r.status === 403) {
            setLockedDl(true);
            setDlPct(null);
            setDlErr("");
            setShowSubAd(true);
            return;
          }
          if (!r.ok && r.status !== 206) {
            throw new Error("download failed");
          }
          const ct = r.headers.get("content-type");
          if (ct) mime = ct.split(";")[0].trim();

          const buf = await r.arrayBuffer();
          parts.push(buf);
          offset += buf.byteLength;

          const cr = r.headers.get("content-range");
          const m = cr?.match(/\/(\d+)$/);
          if (m) total = Number(m[1]);
          if (total > 0) {
            setDlPct(Math.min(100, Math.round((offset / total) * 100)));
          }
          if (r.status === 200 || !buf.byteLength || (total > 0 && offset >= total)) break;
        }

        const blob = new Blob(parts, { type: mime });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = dlName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 15000);
        setDlPct(null);
        return;
      }

      const r = await fetch(dlUrl);
      if (!r.ok) throw new Error("download failed");
      const b = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = dlName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 15000);
      setDlPct(null);
    } catch {
      setDlPct(null);
      setDlErr("تعذر تحميل الحلقة الآن، حاول مرة أخرى.");
    }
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
          controlsList={lockedDl ? "nodownload noremoteplayback" : undefined}
          onContextMenu={(e) => {
            if (lockedDl) e.preventDefault();
          }}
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
      {dlErr && (
        <p style={{ color: "#ff8a8a", margin: "8px 0 0", fontSize: 13 }}>
          {dlErr} <Link href="/premium" style={{ color: "var(--org)", fontWeight: 700 }}>ترقية الاشتراك</Link>
        </p>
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
            <label className="hint">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> تشغيل التالية تلقائيًا
            </label>
          </>
        )}
        {lockedDl ? (
          <button
            type="button"
            className="btn g s"
            onClick={() => setShowSubAd(true)}
            title="التحميل متاح لمشتركي باقة Max و Annual VIP فقط"
          >
            🔒 تحميل (Max / VIP)
          </button>
        ) : (
          !embedUrl &&
          !isHls && (
            <button className="btn g s" onClick={download} disabled={dlPct !== null}>
              {dlPct !== null ? `⏳ جاري التحميل ${dlPct}%` : "⬇ تحميل"}
            </button>
          )
        )}
      </div>

      {mounted && showSubAd &&
        createPortal(
          <div
            className="modal-bg"
            onClick={() => setShowSubAd(false)}
            role="dialog"
            aria-modal="true"
            aria-label="ترقية الاشتراك لتحميل الحلقات"
          >
            <div
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ textAlign: "center", borderColor: "var(--org)" }}
            >
              <div style={{ fontSize: 44, lineHeight: 1.1, marginBottom: 6 }}>💎</div>
              <h3 style={{ margin: "0 0 6px", fontSize: 20 }}>تحميل الحلقات للمشتركين فقط</h3>
              <p className="hint" style={{ margin: "0 0 14px", fontSize: 13.5 }}>
                اشترك الآن في باقة <b>Max</b> أو <b>Annual VIP</b> وحمّل أي حلقة لمشاهدتها أوفلاين بدون إعلانات وبأعلى جودة!
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14, textAlign: "start" }}>
                <div className="box" style={{ margin: 0, padding: 12, borderColor: "var(--pink)" }}>
                  <b style={{ display: "block", color: "var(--pink)", fontSize: 14 }}>👑 Max</b>
                  <div style={{ fontSize: 20, fontWeight: 800, margin: "2px 0" }}>35 ج.م <small className="hint">/ شهر</small></div>
                  <span className="hint" style={{ fontSize: 11.5 }}>تحميل الحلقات • بدون إعلانات • 1080p/4K</span>
                </div>
                <div className="box" style={{ margin: 0, padding: 12, borderColor: "var(--org)" }}>
                  <b style={{ display: "block", color: "var(--org)", fontSize: 14 }}>💎 Annual VIP</b>
                  <div style={{ fontSize: 20, fontWeight: 800, margin: "2px 0" }}>250 ج.م <small className="hint">/ سنة</small></div>
                  <span className="hint" style={{ fontSize: 11.5 }}>وفّر 40% • لقب مخصّص • دخول مبكر • تحميل</span>
                </div>
              </div>
              <div className="row" style={{ justifyContent: "center", margin: 0 }}>
                <Link href="/premium" className="btn p" onClick={() => setShowSubAd(false)}>
                  👑 اشترك الآن وافتح التحميل
                </Link>
                <button type="button" className="btn g" onClick={() => setShowSubAd(false)}>
                  لاحقًا
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
