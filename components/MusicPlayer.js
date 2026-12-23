"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatTime, parseAudioSource } from "@/lib/media.mjs";

export default function MusicPlayer() {
  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const [q, setQ] = useState({ tracks: [], i: -1 });
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [showVid, setShowVid] = useState(true);
  const [err, setErr] = useState("");

  const t = q.tracks[q.i] || null;
  const source = parseAudioSource(t?.url);
  const isVideo = source.kind === "video";
  const isIframe = source.kind === "iframe";

  const activeEl = () => (isVideo ? videoRef.current : audioRef.current);

  const emitState = (extra = {}) => {
    const state = {
      track: t,
      index: q.i,
      tracks: q.tracks,
      playing,
      currentTime,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      error: err,
      sourceKind: source.kind,
      sourceLabel: source.label,
      ...extra,
    };
    if (typeof window !== "undefined") {
      window.__scarfPlayerState = state;
      window.dispatchEvent(new CustomEvent("scarf-player-state", { detail: state }));
    }
  };

  useEffect(() => {
    emitState();
  }, [t?.id, t?.url, q.i, playing, currentTime, duration, volume, muted, shuffle, repeat, err, source.kind]);

  const go = (delta) => {
    if (!q.tracks.length) return;
    if (shuffle && q.tracks.length > 1) {
      let next = q.i;
      while (next === q.i) next = Math.floor(Math.random() * q.tracks.length);
      setQ((cur) => ({ ...cur, i: next }));
      return;
    }
    const nextIdx = q.i + delta;
    if (nextIdx >= 0 && nextIdx < q.tracks.length) {
      setQ((cur) => ({ ...cur, i: nextIdx }));
    } else if (repeat) {
      setQ((cur) => ({ ...cur, i: delta > 0 ? 0 : cur.tracks.length - 1 }));
    }
  };

  const togglePlay = () => {
    if (!t || isIframe) return;
    const el = activeEl();
    if (!el) return;
    setErr("");
    if (el.paused) {
      const p = el.play();
      if (p?.catch) {
        p.catch((e) => {
          setPlaying(false);
          setErr(
            e?.name === "NotAllowedError"
              ? "اضغط زر التشغيل مرة أخرى للسماح بالصوت في المتصفح."
              : "تعذر تشغيل هذا المقطع — تأكد إن الرابط مباشر أو الملف سليم."
          );
        });
      }
    } else {
      el.pause();
    }
  };

  useEffect(() => {
    const onPlayEvent = (e) => {
      const detail = e.detail;
      if (!detail || !Array.isArray(detail.tracks)) return;
      setErr("");
      setQ({ tracks: detail.tracks, i: detail.i });
    };
    const onCmd = (e) => {
      const cmd = e.detail || {};
      if (cmd.type === "toggle") togglePlay();
      if (cmd.type === "next") go(1);
      if (cmd.type === "prev") go(-1);
      if (cmd.type === "shuffle") setShuffle((v) => !v);
      if (cmd.type === "repeat") setRepeat((v) => !v);
      if (cmd.type === "mute") setMuted((v) => !v);
      if (cmd.type === "volume") {
        const v = Math.max(0, Math.min(1, Number(cmd.value)));
        setVolume(v);
        setMuted(v === 0);
      }
      if (cmd.type === "seek") {
        const el = activeEl();
        if (el && Number.isFinite(el.duration) && el.duration > 0) {
          el.currentTime = (Math.max(0, Math.min(100, Number(cmd.pct))) / 100) * el.duration;
        }
      }
    };
    window.addEventListener("scarf-play", onPlayEvent);
    window.addEventListener("scarf-player-cmd", onCmd);
    return () => {
      window.removeEventListener("scarf-play", onPlayEvent);
      window.removeEventListener("scarf-player-cmd", onCmd);
    };
  });

  useEffect(() => {
    const a = audioRef.current;
    const v = videoRef.current;
    if (a) a.volume = muted ? 0 : volume;
    if (v) v.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const a = audioRef.current;
    const v = videoRef.current;
    if (a) a.pause();
    if (v) v.pause();
    setCurrentTime(0);
    setDuration(0);
    setErr("");
    setPlaying(false);

    if (!t) return;
    if (source.kind === "none") {
      setErr("رابط المقطع غير مدعوم أو فارغ.");
      return;
    }
    if (source.kind === "iframe") {
      setPlaying(true);
      return;
    }
    const el = source.kind === "video" ? v : a;
    if (!el) return;
    el.src = source.src;
    el.volume = muted ? 0 : volume;
    el.load();
    const p = el.play();
    if (p?.catch) {
      p.catch((e) => {
        if (e?.name === "NotAllowedError") {
          setErr("اضغط زر التشغيل ▶ لتبدأ الأغنية (المتصفح يحتاج نقرة لتشغيل الصوت).");
        }
      });
    }
  }, [t?.id, t?.url, source.kind, source.src]);

  const onTime = (e) => {
    setCurrentTime(e.target.currentTime || 0);
    if (Number.isFinite(e.target.duration)) setDuration(e.target.duration);
  };

  const onMediaErr = () => {
    if (!t) return;
    setPlaying(false);
    setErr(
      source.label === "Google Drive"
        ? "تعذر تشغيل رابط Google Drive مباشرة (تأكد إن المشاركة: أي شخص لديه الرابط، أو ارفع الملف مباشرة/استخدم YouTube)."
        : "تعذر تحميل ملف الصوت — قد يكون الرابط منتهي الصلاحية أو بصيغة غير مدعومة من المتصفح."
    );
  };

  const onEnded = () => {
    if (repeat && q.tracks.length === 1) {
      const el = activeEl();
      if (el) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
      return;
    }
    go(1);
  };

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => { setPlaying(true); setErr(""); }}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={onTime}
        onTimeUpdate={onTime}
        onEnded={onEnded}
        onError={onMediaErr}
      />
      <video
        ref={videoRef}
        playsInline
        preload="metadata"
        controls={false}
        onPlay={() => { setPlaying(true); setErr(""); }}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={onTime}
        onTimeUpdate={onTime}
        onEnded={onEnded}
        onError={onMediaErr}
        className="mp-float-media"
        style={{
          display: t && isVideo && showVid ? "block" : "none",
          width: "min(280px, 78vw)",
          maxHeight: 170,
        }}
      />
      {t && isIframe && showVid && (
        <iframe
          key={t.id + source.src}
          src={source.src}
          title={t.title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="mp-float-media"
          style={{
            width: "min(320px, 88vw)",
            height: source.label === "SoundCloud" ? 130 : 185,
          }}
        />
      )}

      {t && (
        <div className="mp">
          <Link href="/music" className="mp-art" title="فتح مشغل Scarf Spotify">
            {t.cover ? <img src={t.cover} alt={t.title} /> : isVideo ? "🎬" : "♪"}
          </Link>
          <div className="mp-meta">
            <b>{t.title}</b>
            <span>{t.artist || source.label || "Scarf Music"}</span>
          </div>

          <div className="mp-ctrl">
            <button className={"mp-ic" + (shuffle ? " on" : "")} onClick={() => setShuffle((v) => !v)} title="عشوائي">
              🔀
            </button>
            <button className="mp-ic" onClick={() => go(-1)} title="السابق">⏮</button>
            {!isIframe && (
              <button className="mp-play" onClick={togglePlay} title={playing ? "إيقاف مؤقت" : "تشغيل"}>
                {playing ? "⏸" : "▶"}
              </button>
            )}
            <button className="mp-ic" onClick={() => go(1)} title="التالي">⏭</button>
            <button className={"mp-ic" + (repeat ? " on" : "")} onClick={() => setRepeat((v) => !v)} title="تكرار">
              🔁
            </button>
          </div>

          {!isIframe && (
            <div className="mp-seek">
              <span className="mp-time">{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={pct}
                onChange={(e) => {
                  const el = activeEl();
                  if (el && Number.isFinite(el.duration) && el.duration > 0) {
                    el.currentTime = (Number(e.target.value) / 100) * el.duration;
                  }
                }}
              />
              <span className="mp-time">{formatTime(duration)}</span>
            </div>
          )}

          {(isVideo || isIframe) && (
            <button className="btn g s" onClick={() => setShowVid((v) => !v)} title="إظهار/إخفاء المشغل">
              {showVid ? "إخفاء" : "عرض"}
            </button>
          )}

          {!isIframe && (
            <div className="mp-vol">
              <button className="mp-ic" onClick={() => setMuted((v) => !v)} title="كتم الصوت" style={{ width: 28, height: 28 }}>
                {muted || volume === 0 ? "🔇" : volume < 0.5 ? "🔉" : "🔊"}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                }}
              />
            </div>
          )}

          <button
            className="mp-ic"
            onClick={() => {
              if (audioRef.current) audioRef.current.pause();
              if (videoRef.current) videoRef.current.pause();
              setQ({ tracks: [], i: -1 });
              setErr("");
            }}
            title="إغلاق المشغل"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
