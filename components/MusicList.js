"use client";
import { isVideoMediaUrl } from "@/lib/discord.mjs";

export default function MusicList({ tracks, admin }) {
  const play = (i) => window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks, i } }));
  return (
    <div className="box">
      {tracks.map((t, i) => {
        const isVid = isVideoMediaUrl(t.url);
        return (
          <div className="row" key={t.id} style={{ borderBottom: "1px solid var(--line)", padding: "6px 0" }}>
            <span style={{ flex: 1, cursor: "pointer" }} onClick={() => play(i)}>
              {isVid ? "🎬" : "♪"} <b>{t.title}</b>{" "}
              <span className="hint">{t.artist}{isVid ? " • فيديو بصوت" : ""}</span>{" "}
              {t.hidden && <span className="tag bad">مخفي</span>}
            </span>
            <button className="btn s c" onClick={() => play(i)}>▶ تشغيل</button>
            {admin && (
              <button
                className="btn s g"
                onClick={async () => {
                  if (confirm("حذف المقطع؟")) {
                    await fetch("/api/music?id=" + t.id, { method: "DELETE" });
                    location.reload();
                  }
                }}
              >
                حذف
              </button>
            )}
          </div>
        );
      })}
      {!tracks.length && <p className="hint">لا توجد مقاطع بعد.</p>}
    </div>
  );
}
