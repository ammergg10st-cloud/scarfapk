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

function qualityTag(h = 0) {
  if (h >= 2160) return "4K UHD";
  if (h >= 1440) return "1440p QHD";
  if (h >= 1080) return "1080p HD";
  if (h >= 720) return "720p HD";
  if (h >= 480) return "480p";
  if (h >= 360) return "360p";
  if (h > 0) return `${h}p`;
  return "";
}

export default function Player({ ep, animeId, src, poster, hq, canHQ, canDl, startAt, prev, next, ad, dlName = "scarf-episode.mp4" }) {
  const v = useRef(), last = useRef(0), hls = useRef();
  const embedUrl = toEmbedUrl(src);
  const isHls = !embedUrl && /\.m3u8(\?|$)/.test(src || "");
  const [q, setQ] = useState("n");
  const [hlsLevels, setHlsLevels] = useState([]); // [{ idx, height, label }]
  const [hlsLevel, setHlsLevel] = useState(-1); // -1 = Auto
  const [activeRes, setActiveRes] = useState("");
  const [err, setErr] = useState(false);
  const [auto, setAuto] = useState(true);
  const [pre, setPre] = useState(false);
  const [n, setN] = useState(5);
  const [dlPct, setDlPct] = useState(null);
  const [dlErr, setDlErr] = useState("");
  const [showSubAd, setShowSubAd] = useState(false);
  const [lockedDl, setLockedDl] = useState(!canDl);
  const [mounted, setMounted] = useState(false);
  const [speed, setSpeed] = useState("1");

  useEffect(() => {
    setLockedDl(!canDl);
  }, [canDl]);

  useEffect(() => {
    setMounted(true);
    try {
      const savedQ = localStorage.getItem("scarf_pref_q");
      if (savedQ === "h" && hq && canHQ && !isHls) setQ("h");
    } catch {}
  }, [hq, canHQ, isHls]);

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
      if (el.videoHeight) setActiveRes(qualityTag(el.videoHeight));
      if (startAt > 5 && startAt < el.duration - 5) el.currentTime = startAt;
    };
    el.addEventListener("loadedmetadata", m, { once: true });
  }, [embedUrl, startAt]);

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
      const h = new Hls({ capLevelToPlayerSize: false, autoStartLoad: true });
      hls.current = h;
      h.loadSource(src);
      h.attachMedia(el);
      h.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
        const list = (data?.levels || [])
          .map((lv, idx) => ({
            idx,
            height: Number(lv.height || 0),
            bitrate: Number(lv.bitrate || 0),
            label: qualityTag(Number(lv.height || 0)) || `${Math.round((lv.bitrate || 0) / 1000)} kbps`,
          }))
          .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);
        setHlsLevels(list);

        // Restore preferred resolution if allowed
        try {
          const pref = Number(localStorage.getItem("scarf_pref_res") || 0);
          if (pref > 0) {
            const match = list.find((x) => x.height === pref);
            if (match && (match.height < 1080 || canHQ)) {
              h.currentLevel = match.idx;
              setHlsLevel(match.idx);
            }
          }
        } catch {}
      });
      h.on(Hls.Events.LEVEL_SWITCHED, (_e, data) => {
        const lv = h.levels?.[data?.level];
        if (lv?.height) setActiveRes(qualityTag(lv.height));
      });
      h.on(Hls.Events.ERROR, (_e, d) => {
        if (d.fatal) setErr(true);
      });
    });
    return () => {
      dead = true;
      hls.current?.destroy();
      setHlsLevels([]);
    };
  }, [src, isHls, canHQ]);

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

  function changeHlsQuality(e) {
    const val = Number(e.target.value);
    const h = hls.current;
    if (!h) return;
    if (val >= 0) {
      const target = hlsLevels.find((x) => x.idx === val);
      if (target && target.height >= 1080 && !canHQ) {
        setShowSubAd(true);
        return;
      }
      h.currentLevel = val;
      setHlsLevel(val);
      if (target?.label) setActiveRes(target.label);
      try { localStorage.setItem("scarf_pref_res", String(target?.height || 0)); } catch {}
    } else {
      h.currentLevel = -1;
      setHlsLevel(-1);
      try { localStorage.setItem("scarf_pref_res", "0"); } catch {}
    }
  }

  function quality(e) {
    const val = e.target.value;
    if (val === "h" && !canHQ) {
      setShowSubAd(true);
      return;
    }
    const el = v.current;
    const t = el.currentTime;
    const play = !el.paused;
    setQ(val);
    try { localStorage.setItem("scarf_pref_q", val); } catch {}
    el.src = val === "h" ? hq : src;
    el.addEventListener(
      "loadedmetadata",
      () => {
        if (el.videoHeight) setActiveRes(qualityTag(el.videoHeight));
        el.currentTime = t;
        if (play) el.play();
      },
      { once: true }
    );
  }

  async function togglePiP() {
    try {
      const el = v.current;
      if (!el) return;
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (el.requestPictureInPicture) await el.requestPictureInPicture();
    } catch {}
  }

  async function download() {
    if (lockedDl) {
      setShowSubAd(true);
      return;
    }
    if (dlPct !== null) return;
    setDlErr("");

    try {
      const targetUrl = String(q === "h" && hq ? hq : src || "");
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
          src={isHls ? undefined : q === "h" && hq ? hq : src}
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

      <div className="row" style={{ gap: 8 }}>
        {prev && <Link className="btn g s" href={"/watch/" + prev}>السابقة</Link>}
        {next && <Link className="btn g s" href={"/watch/" + next}>التالية</Link>}
        {!embedUrl && (
          <>
            <select
              aria-label="سرعة التشغيل"
              value={speed}
              onChange={(e) => {
                setSpeed(e.target.value);
                if (v.current) v.current.playbackRate = +e.target.value;
              }}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                <option key={r} value={String(r)}>{r}x</option>
              ))}
            </select>

            {/* Real HLS Multi-Resolution Quality Selector */}
            {isHls && hlsLevels.length > 1 && (
              <select
                aria-label="دقة الفيديو"
                value={String(hlsLevel)}
                onChange={changeHlsQuality}
                style={{ borderColor: "var(--cyan)" }}
              >
                <option value="-1">🎞 تلقائي{activeRes ? ` (${activeRes})` : ""}</option>
                {hlsLevels.map((lv) => (
                  <option key={lv.idx} value={String(lv.idx)}>
                    {lv.height >= 1080 && !canHQ ? `🔒 ${lv.label} (Plus)` : lv.label}
                  </option>
                ))}
              </select>
            )}

            {/* Direct Video Dual Quality Selector (Standard vs 1080p/4K) */}
            {hq && !isHls && (
              <select aria-label="دقة الفيديو" value={q} onChange={quality} style={{ borderColor: "var(--cyan)" }}>
                <option value="n">🎞 جودة عادية</option>
                <option value="h">{canHQ ? "✨ 1080p / 4K" : "🔒 1080p / 4K (Plus)"}</option>
              </select>
            )}

            {/* Live Active Resolution Badge */}
            {activeRes && (
              <span className="tag ok" style={{ fontSize: 11 }} title="الدقة الحالية للفيديو">
                🎞 {activeRes}
              </span>
            )}

            <button type="button" className="btn g s" onClick={() => { if (v.current) v.current.currentTime += 85; }}>
              تخطي المقدمة +85ث
            </button>
            <button type="button" className="btn g s" onClick={togglePiP} title="نافذة مصغّرة">
              ⧉ PiP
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
            aria-label="ترقية الاشتراك لتحميل أو رفع الدقة"
          >
            <div
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ textAlign: "center", borderColor: "var(--org)" }}
            >
              <div style={{ fontSize: 44, lineHeight: 1.1, marginBottom: 6 }}>💎</div>
              <h3 style={{ margin: "0 0 6px", fontSize: 20 }}>الجودة العالية والتحميل للمشتركين</h3>
              <p className="hint" style={{ margin: "0 0 14px", fontSize: 13.5 }}>
                اشترك الآن في باقة <b>Plus</b> لدقة <b>1080p / 4K</b> أو باقة <b>Max / Annual VIP</b> لتحميل أي حلقة أوفلاين بدون إعلانات!
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14, textAlign: "start" }}>
                <div className="box" style={{ margin: 0, padding: 12, borderColor: "var(--cyan)" }}>
                  <b style={{ display: "block", color: "var(--cyan)", fontSize: 14 }}>✨ Plus</b>
                  <div style={{ fontSize: 20, fontWeight: 800, margin: "2px 0" }}>25 ج.م <small className="hint">/ شهر</small></div>
                  <span className="hint" style={{ fontSize: 11.5 }}>دقة 1080p / 4K • بدون إعلانات</span>
                </div>
                <div className="box" style={{ margin: 0, padding: 12, borderColor: "var(--pink)" }}>
                  <b style={{ display: "block", color: "var(--pink)", fontSize: 14 }}>👑 Max</b>
                  <div style={{ fontSize: 20, fontWeight: 800, margin: "2px 0" }}>35 ج.م <small className="hint">/ شهر</small></div>
                  <span className="hint" style={{ fontSize: 11.5 }}>تحميل الحلقات • 1080p/4K • بدون إعلانات</span>
                </div>
                <div className="box" style={{ margin: 0, padding: 12, borderColor: "var(--org)" }}>
                  <b style={{ display: "block", color: "var(--org)", fontSize: 14 }}>💎 Annual VIP</b>
                  <div style={{ fontSize: 20, fontWeight: 800, margin: "2px 0" }}>250 ج.م <small className="hint">/ سنة</small></div>
                  <span className="hint" style={{ fontSize: 11.5 }}>وفّر 40% • لقب مخصّص • تحميل • 4K</span>
                </div>
              </div>
              <div className="row" style={{ justifyContent: "center", margin: 0 }}>
                <Link href="/premium" className="btn p" onClick={() => setShowSubAd(false)}>
                  👑 اشترك الآن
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
