"use client";
import { useEffect, useRef, useState } from "react";
export default function MusicPlayer() {
  const a = useRef(), [q, setQ] = useState({ tracks: [], i: -1 }), [playing, setPlaying] = useState(false), [pos, setPos] = useState(0);
  useEffect(() => { const h = (e) => setQ(e.detail); window.addEventListener("scarf-play", h); return () => window.removeEventListener("scarf-play", h); }, []);
  const t = q.tracks[q.i];
  useEffect(() => { if (t && a.current) { a.current.src = t.url; a.current.play().catch(() => {}); } }, [t?.id]);
  const go = (d) => q.tracks[q.i + d] && setQ({ ...q, i: q.i + d });
  return (
    <>
      <audio ref={a} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setPos(e.target.duration ? (e.target.currentTime / e.target.duration) * 100 : 0)} onEnded={() => go(1)} />
      {t && (
        <div className="mp">
          <b style={{ minWidth: 110, fontSize: 13 }}>{t.title}{t.artist ? " — " + t.artist : ""}</b>
          <button className="btn g s" onClick={() => go(-1)}>السابق</button>
          <button className="btn p s" onClick={() => (playing ? a.current.pause() : a.current.play())}>{playing ? "إيقاف" : "تشغيل"}</button>
          <button className="btn g s" onClick={() => go(1)}>التالي</button>
          <input type="range" style={{ flex: 1 }} value={pos} onChange={(e) => { if (a.current.duration) a.current.currentTime = (e.target.value / 100) * a.current.duration; }} />
        </div>
      )}
    </>
  );
}
