"use client";
import { useEffect, useRef, useState } from "react";
import { isVideoMediaUrl } from "@/lib/discord.mjs";

export default function MusicPlayer() {
  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const [q, setQ] = useState({ tracks: [], i: -1 });
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [showVid, setShowVid] = useState(true);

  useEffect(() => {
    const h = (e) => setQ(e.detail);
    window.addEventListener("scarf-play", h);
    return () => window.removeEventListener("scarf-play", h);
  }, []);

  const t = q.tracks[q.i];
  const isVideo = isVideoMediaUrl(t?.url);
  const activeEl = () => (isVideo ? videoRef.current : audioRef.current);

  useEffect(() => {
    if (audioRef.current) audioRef.current.pause();
    if (videoRef.current) videoRef.current.pause();
    setPos(0);
    if (!t) return;
    const el = isVideo ? videoRef.current : audioRef.current;
    if (el) {
      el.src = t.url;
      el.play().catch(() => {});
    }
  }, [t?.id, t?.url, isVideo]);

  const go = (d) => q.tracks[q.i + d] && setQ({ ...q, i: q.i + d });
  const onTime = (e) => setPos(e.target.duration ? (e.target.currentTime / e.target.duration) * 100 : 0);

  return (
    <>
      <audio
        ref={audioRef}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={onTime}
        onEnded={() => go(1)}
      />
      <video
        ref={videoRef}
        playsInline
        controls={false}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={onTime}
        onEnded={() => go(1)}
        style={{
          display: t && isVideo && showVid ? "block" : "none",
          position: "fixed",
          bottom: 70,
          insetInlineEnd: 14,
          width: "min(280px, 78vw)",
          maxHeight: 170,
          zIndex: 42,
          borderRadius: 12,
          border: "1px solid var(--cyan)",
          boxShadow: "0 12px 32px #000c",
          background: "#000",
        }}
      />
      {t && (
        <div className="mp">
          <b style={{ minWidth: 100, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {isVideo ? "🎬 " : "♪ "}
            {t.title}
            {t.artist ? " — " + t.artist : ""}
          </b>
          <button className="btn g s" onClick={() => go(-1)}>السابق</button>
          <button
            className="btn p s"
            onClick={() => {
              const el = activeEl();
              if (!el) return;
              playing ? el.pause() : el.play().catch(() => {});
            }}
          >
            {playing ? "إيقاف" : "تشغيل"}
          </button>
          <button className="btn g s" onClick={() => go(1)}>التالي</button>
          {isVideo && (
            <button className="btn g s" onClick={() => setShowVid((v) => !v)} title="إظهار/إخفاء الفيديو">
              {showVid ? "صوت فقط" : "فيديو"}
            </button>
          )}
          <input
            type="range"
            style={{ flex: 1, minWidth: 60 }}
            value={pos}
            onChange={(e) => {
              const el = activeEl();
              if (el?.duration) el.currentTime = (e.target.value / 100) * el.duration;
            }}
          />
          <button
            className="btn g s"
            onClick={() => {
              if (audioRef.current) audioRef.current.pause();
              if (videoRef.current) videoRef.current.pause();
              setQ({ tracks: [], i: -1 });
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
