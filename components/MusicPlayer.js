"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatTime, getEmbedInfo } from "@/lib/music.mjs";

const Ic = ({ size = 18, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const IcShuffle = () => (
  <Ic size={17}>
    <polyline points="16 3 21 3 21 8" />
    <line x1="4" y1="20" x2="21" y2="3" />
    <polyline points="21 16 21 21 16 21" />
    <line x1="15" y1="15" x2="21" y2="21" />
    <line x1="4" y1="4" x2="9" y2="9" />
  </Ic>
);
const IcPrev = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 5h2v14H6V5zm3.5 7 9.5 7V5l-9.5 7z" />
  </svg>
);
const IcNext = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16 5h2v14h-2V5zM5 19l9.5-7L5 5v14z" />
  </svg>
);
const IcPlay = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" style={{ transform: "translateX(1px)" }} aria-hidden="true">
    <path d="M6 4.5v15l13-7.5-13-7.5z" />
  </svg>
);
const IcPause = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="4.5" width="4.5" height="15" rx="1.4" />
    <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.4" />
  </svg>
);
const IcRepeat = ({ one }) => (
  <Ic size={17}>
    <polyline points="17 1 21 5 17 9" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <polyline points="7 23 3 19 7 15" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    {one && <text x="12" y="15" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none" fontWeight="800">1</text>}
  </Ic>
);
const IcLyrics = () => (
  <Ic size={17}>
    <path d="M4 6h16M4 12h10M4 18h13" />
    <circle cx="19" cy="17" r="2.2" fill="currentColor" stroke="none" />
  </Ic>
);
const IcVol = ({ muted, low }) => (
  <Ic size={17}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
    {muted ? (
      <>
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </>
    ) : low ? (
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    ) : (
      <>
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M19 5a9.5 9.5 0 0 1 0 14" />
      </>
    )}
  </Ic>
);
const IcClose = () => (
  <Ic size={16}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </Ic>
);

export default function MusicPlayer() {
  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const [q, setQ] = useState({ tracks: [], i: -1, shuffle: false });
  const [playing, setPlaying] = useState(false);
  const [curTime, setCurTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [repeat, setRepeat] = useState("off"); // off | all | one
  const [showVid, setShowVid] = useState(true);
  const [errMsg, setErrMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const t = q.tracks[q.i];
  const embed = getEmbedInfo(t?.url);
  const isVideo = !embed && (Boolean(t?.isVideo) || /^data:video\//i.test(t?.url || "") || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(t?.url || ""));
  const activeEl = () => (embed ? null : isVideo ? videoRef.current : audioRef.current);

  useEffect(() => {
    document.body.classList.toggle("has-player", Boolean(t));
    return () => document.body.classList.remove("has-player");
  }, [Boolean(t)]);

  const emitState = (trackId, isPlay, time = 0, dur = 0) => {
    window.dispatchEvent(
      new CustomEvent("scarf-player-state", {
        detail: { trackId, playing: isPlay, curTime: time, duration: dur },
      })
    );
  };

  useEffect(() => {
    const onPlay = (e) => {
      const detail = e.detail || {};
      if (!Array.isArray(detail.tracks) || !detail.tracks.length) return;
      setErrMsg("");
      setQ({
        tracks: detail.tracks,
        i: Math.max(0, Math.min(detail.i ?? 0, detail.tracks.length - 1)),
        shuffle: Boolean(detail.shuffle),
      });
    };
    const onToggle = () => {
      const el = activeEl();
      if (!el) return;
      if (el.paused) el.play().catch(() => setErrMsg("اضغط زر التشغيل مرة أخرى لبدء الصوت"));
      else el.pause();
    };
    const onSeek = (e) => {
      const el = activeEl();
      const targetTime = Number(e.detail?.time);
      if (!el || !Number.isFinite(targetTime)) return;
      const clamped = Math.max(0, el.duration ? Math.min(el.duration, targetTime) : targetTime);
      el.currentTime = clamped;
      setCurTime(clamped);
      emitState(t?.id || null, !el.paused, clamped, el.duration || duration || 0);
      if (e.detail?.autoplay && el.paused) {
        el.play().catch(() => {});
      }
    };
    const onAskState = () => {
      const el = activeEl();
      emitState(t?.id || null, playing, el?.currentTime || curTime, el?.duration || duration);
    };
    window.addEventListener("scarf-play", onPlay);
    window.addEventListener("scarf-player-toggle", onToggle);
    window.addEventListener("scarf-player-seek", onSeek);
    window.addEventListener("scarf-player-request-state", onAskState);
    return () => {
      window.removeEventListener("scarf-play", onPlay);
      window.removeEventListener("scarf-player-toggle", onToggle);
      window.removeEventListener("scarf-player-seek", onSeek);
      window.removeEventListener("scarf-player-request-state", onAskState);
    };
  });

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
    if (videoRef.current) videoRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const a = audioRef.current;
    const v = videoRef.current;
    if (a) { a.pause(); a.removeAttribute("src"); a.load(); }
    if (v) { v.pause(); v.removeAttribute("src"); v.load(); }
    setCurTime(0);
    setDuration(0);
    setErrMsg("");

    if (!t?.url) {
      setPlaying(false);
      emitState(null, false);
      return;
    }

    if (embed) {
      setLoading(false);
      setPlaying(true);
      emitState(t.id, true);
      return;
    }

    const el = isVideo ? v : a;
    if (!el) return;
    setLoading(true);
    el.src = t.url;
    el.volume = muted ? 0 : volume;
    el.load();
    const p = el.play();
    if (p?.catch) {
      p.catch((err) => {
        setLoading(false);
        if (err?.name === "NotAllowedError") {
          setErrMsg("اضغط ▶ لتشغيل المقطع (المتصفح منع التشغيل التلقائي)");
        }
      });
    }
    emitState(t.id, true);
  }, [t?.id, t?.url, isVideo]);

  const go = (d, fromEnded = false) => {
    if (!q.tracks.length) return;
    if (fromEnded && repeat === "one") {
      const el = activeEl();
      if (el) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
      return;
    }
    if (q.shuffle && q.tracks.length > 1) {
      let nextIdx = q.i;
      while (nextIdx === q.i) nextIdx = Math.floor(Math.random() * q.tracks.length);
      setQ({ ...q, i: nextIdx });
      return;
    }
    const target = q.i + d;
    if (q.tracks[target]) {
      setQ({ ...q, i: target });
    } else if (repeat === "all" || (!fromEnded && d !== 0)) {
      setQ({ ...q, i: d > 0 ? 0 : q.tracks.length - 1 });
    }
  };

  const onTime = (e) => {
    const ct = e.target.currentTime || 0;
    const dur = Number.isFinite(e.target.duration) && e.target.duration > 0 ? e.target.duration : 0;
    setCurTime(ct);
    if (dur > 0) setDuration(dur);
    emitState(t?.id || null, !e.target.paused, ct, dur || duration);
  };

  const onError = () => {
    setLoading(false);
    setPlaying(false);
    emitState(t?.id || null, false);
    setErrMsg("تعذر تشغيل هذا الملف الصوتي — تأكد من سلامة الملف أو الرابط.");
  };

  const togglePlayback = () => {
    const el = activeEl();
    if (!el) return;
    if (playing) el.pause();
    else {
      setErrMsg("");
      el.play().catch(onError);
    }
  };

  const closePlayer = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.removeAttribute("src"); }
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.removeAttribute("src"); }
    setPlaying(false);
    setErrMsg("");
    setQ({ tracks: [], i: -1, shuffle: false });
    emitState(null, false);
  };

  const pct = duration > 0 ? Math.min(100, (curTime / duration) * 100) : 0;
  const volPct = (muted ? 0 : volume) * 100;

  return (
    <>
      <audio
        ref={audioRef}
        preload="metadata"
        playsInline
        onLoadStart={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onPlay={() => { setPlaying(true); setErrMsg(""); setLoading(false); emitState(t?.id || null, true); }}
        onPause={() => { setPlaying(false); emitState(t?.id || null, false); }}
        onTimeUpdate={onTime}
        onLoadedMetadata={onTime}
        onEnded={() => go(1, true)}
        onError={onError}
      />
      <video
        ref={videoRef}
        preload="metadata"
        playsInline
        controls={false}
        onLoadStart={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onPlay={() => { setPlaying(true); setErrMsg(""); setLoading(false); emitState(t?.id || null, true); }}
        onPause={() => { setPlaying(false); emitState(t?.id || null, false); }}
        onTimeUpdate={onTime}
        onLoadedMetadata={onTime}
        onEnded={() => go(1, true)}
        onError={onError}
        className="sp-float-vid"
        style={{ display: t && isVideo && showVid ? "block" : "none" }}
      />
      {t && embed && showVid && (
        <div
          className="sp-float-vid"
          style={{ height: embed.kind === "soundcloud" ? 132 : 186 }}
        >
          <iframe
            key={t.id}
            src={embed.src}
            title={t.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            style={{ width: "100%", height: "100%", border: 0 }}
          />
        </div>
      )}
      {t && (
        <div className="sp-player" role="region" aria-label="مشغل الموسيقى">
          {/* Thin top ambient progress bar (great on mobile!) */}
          <div className="sp-p-top-bar" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </div>

          {errMsg && (
            <div className="sp-err">
              <span>{errMsg}</span>
              <button type="button" onClick={() => setErrMsg("")} aria-label="إغلاق">
                <IcClose />
              </button>
            </div>
          )}

          {/* Track Info */}
          <Link href={`/music/${t.id}`} className="sp-p-left no-sel" title="افتح صفحة الأغنية والكلمات والتعليقات">
            <div className={"sp-art sp-p-art" + (playing ? " spin" : "")}>
              {t.cover ? <img src={t.cover} alt={t.title} draggable={false} /> : <span>{isVideo ? "🎬" : "♪"}</span>}
            </div>
            <div className="sp-p-text">
              <b>{t.title}</b>
              <span>{t.artist || t.album || "Scarf Studio"}</span>
            </div>
            {playing && (
              <span className="sp-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
          </Link>

          {/* Center Controls + Progress */}
          <div className="sp-p-center">
            <div className="sp-p-btns">
              <button
                type="button"
                className={"sp-ico sp-desk-only" + (q.shuffle ? " on" : "")}
                onClick={() => setQ((cur) => ({ ...cur, shuffle: !cur.shuffle }))}
                title="تشغيل عشوائي"
              >
                <IcShuffle />
              </button>
              <button type="button" className="sp-ico sp-desk-only" onClick={() => go(-1)} title="السابق">
                <IcPrev />
              </button>
              <button
                type="button"
                className="sp-play-btn"
                onClick={togglePlayback}
                title={playing ? "إيقاف مؤقت" : "تشغيل"}
                aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}
              >
                {loading ? <span className="sp-spin-dot" /> : playing ? <IcPause /> : <IcPlay />}
              </button>
              <button type="button" className="sp-ico" onClick={() => go(1)} title="التالي" aria-label="التالي">
                <IcNext />
              </button>
              <button
                type="button"
                className={"sp-ico sp-desk-only" + (repeat !== "off" ? " on" : "")}
                onClick={() => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"))}
                title={repeat === "one" ? "تكرار المقطع" : repeat === "all" ? "تكرار القائمة" : "بدون تكرار"}
              >
                <IcRepeat one={repeat === "one"} />
              </button>
            </div>
            <div className="sp-p-seek">
              <span>{formatTime(curTime)}</span>
              <input
                type="range"
                className="sp-slider"
                min={0}
                max={100}
                step={0.1}
                value={pct}
                aria-label="شريط التقدم"
                style={{ background: `linear-gradient(90deg,var(--cyan) 0%,var(--pink) ${pct}%,#ffffff24 ${pct}%)` }}
                onChange={(e) => {
                  const el = activeEl();
                  if (el && Number.isFinite(el.duration) && el.duration > 0) {
                    el.currentTime = (Number(e.target.value) / 100) * el.duration;
                  }
                }}
              />
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right Controls */}
          <div className="sp-p-right">
            <Link href={`/music/${t.id}`} className="sp-ico" title="الكلمات والتعليقات" aria-label="الكلمات">
              <IcLyrics />
            </Link>
            {(isVideo || embed) && (
              <button
                type="button"
                className="btn g s sp-desk-only"
                onClick={() => setShowVid((v) => !v)}
                style={{ padding: "4px 10px", fontSize: 11 }}
              >
                {showVid ? (embed ? "إخفاء" : "صوت") : (embed ? embed.label : "فيديو")}
              </button>
            )}
            <div className="sp-vol">
              <button type="button" className="sp-ico" onClick={() => setMuted((m) => !m)} title="كتم الصوت" aria-label="كتم الصوت">
                <IcVol muted={muted || volume === 0} low={volume < 0.5} />
              </button>
              <input
                type="range"
                className="sp-slider"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                aria-label="مستوى الصوت"
                style={{ background: `linear-gradient(90deg,var(--cyan) 0%,var(--accent2) ${volPct}%,#ffffff24 ${volPct}%)` }}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
              />
            </div>
            <button type="button" className="sp-ico sp-close" onClick={closePlayer} title="إغلاق المشغل" aria-label="إغلاق المشغل">
              <IcClose />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
