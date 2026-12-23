"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatTime, getEmbedInfo } from "@/lib/music.mjs";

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

  const closePlayer = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.removeAttribute("src"); }
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.removeAttribute("src"); }
    setPlaying(false);
    setErrMsg("");
    setQ({ tracks: [], i: -1, shuffle: false });
    emitState(null, false);
  };

  const pct = duration > 0 ? Math.min(100, (curTime / duration) * 100) : 0;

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
        style={{
          display: t && isVideo && showVid ? "block" : "none",
          position: "fixed",
          bottom: 92,
          insetInlineEnd: 14,
          width: "min(290px, 80vw)",
          maxHeight: 175,
          zIndex: 42,
          borderRadius: 14,
          border: "1px solid var(--cyan)",
          boxShadow: "0 14px 36px #000d",
          background: "#000",
        }}
      />
      {t && embed && showVid && (
        <div
          style={{
            position: "fixed",
            bottom: 92,
            insetInlineEnd: 14,
            width: "min(340px, 88vw)",
            height: embed.kind === "soundcloud" ? 132 : 196,
            zIndex: 42,
            borderRadius: 14,
            overflow: "hidden",
            border: "1px solid var(--cyan)",
            boxShadow: "0 14px 36px #000d",
            background: "#000",
          }}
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
        <div className="sp-player">
          {errMsg && (
            <div className="sp-err">
              <span>{errMsg}</span>
              <button type="button" onClick={() => setErrMsg("")} aria-label="إغلاق">✕</button>
            </div>
          )}

          {/* Track Info (click to open song & lyrics page) */}
          <Link href={`/music/${t.id}`} className="sp-p-left" title="افتح صفحة الأغنية والكلمات والتعليقات">
            <div className="sp-art" style={{ width: 46, height: 46, borderRadius: 10 }}>
              {t.cover ? <img src={t.cover} alt={t.title} /> : <span>{isVideo ? "🎬" : "♪"}</span>}
            </div>
            <div className="sp-p-text">
              <b>{t.title}</b>
              <span>{t.artist || t.album || "اضغط للكلمات والتعليقات"}</span>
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
                className={"sp-ico" + (q.shuffle ? " on" : "")}
                onClick={() => setQ((cur) => ({ ...cur, shuffle: !cur.shuffle }))}
                title="تشغيل عشوائي"
              >
                🔀
              </button>
              <button type="button" className="sp-ico" onClick={() => go(-1)} title="السابق">⏮</button>
              <button
                type="button"
                className="sp-play-btn"
                onClick={() => {
                  const el = activeEl();
                  if (!el) return;
                  if (playing) el.pause();
                  else {
                    setErrMsg("");
                    el.play().catch(onError);
                  }
                }}
                title={playing ? "إيقاف مؤقت" : "تشغيل"}
              >
                {loading ? "…" : playing ? "❚❚" : "▶"}
              </button>
              <button type="button" className="sp-ico" onClick={() => go(1)} title="التالي">⏭</button>
              <button
                type="button"
                className={"sp-ico" + (repeat !== "off" ? " on" : "")}
                onClick={() => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"))}
                title={repeat === "one" ? "تكرار المقطع" : repeat === "all" ? "تكرار القائمة" : "بدون تكرار"}
              >
                {repeat === "one" ? "🔂" : "🔁"}
              </button>
            </div>
            <div className="sp-p-seek">
              <span>{formatTime(curTime)}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={pct}
                aria-label="شريط التقدم"
                style={{ background: `linear-gradient(90deg,var(--cyan) ${pct}%,#ffffff26 ${pct}%)` }}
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
            <Link href={`/music/${t.id}`} className="sp-ico" title="الكلمات والتعليقات">📜</Link>
            {(isVideo || embed) && (
              <button
                type="button"
                className="btn g s"
                onClick={() => setShowVid((v) => !v)}
                style={{ padding: "4px 8px", fontSize: 11 }}
              >
                {showVid ? (embed ? "إخفاء" : "صوت") : (embed ? embed.label : "فيديو")}
              </button>
            )}
            <div className="sp-vol">
              <button type="button" className="sp-ico" onClick={() => setMuted((m) => !m)} title="كتم الصوت">
                {muted || volume === 0 ? "🔇" : volume < 0.5 ? "🔉" : "🔊"}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                aria-label="مستوى الصوت"
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
              />
            </div>
            <button type="button" className="sp-ico" onClick={closePlayer} title="إغلاق المشغل">✕</button>
          </div>
        </div>
      )}
    </>
  );
}
