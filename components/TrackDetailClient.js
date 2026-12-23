"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getEmbedInfo } from "@/lib/music.mjs";

export default function TrackDetailClient({ track, queue, me, canManage, initialSaved, initialSaveCount, initialComments }) {
  const [saved, setSaved] = useState(Boolean(initialSaved));
  const [saveCount, setSaveCount] = useState(initialSaveCount || 0);
  const [comments, setComments] = useState(initialComments || []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [playerState, setPlayerState] = useState({ trackId: null, playing: false });

  const [lyrics, setLyrics] = useState(track.lyrics || "");
  const [editingLyrics, setEditingLyrics] = useState(false);
  const [draftLyrics, setDraftLyrics] = useState(track.lyrics || "");
  const [lyricsMsg, setLyricsMsg] = useState("");

  const isCurrent = playerState.trackId === track.id;
  const isPlaying = isCurrent && playerState.playing;
  const embed = getEmbedInfo(track.url);
  const canDownload = !embed && (track.url?.startsWith("/api/music/stream/") || /^https?:\/\//i.test(track.url || ""));

  useEffect(() => {
    const h = (e) => {
      if (e.detail) {
        setPlayerState({ trackId: e.detail.trackId || null, playing: Boolean(e.detail.playing) });
      }
    };
    window.addEventListener("scarf-player-state", h);
    return () => window.removeEventListener("scarf-player-state", h);
  }, []);

  function onPlay() {
    if (isCurrent) {
      window.dispatchEvent(new CustomEvent("scarf-player-toggle"));
    } else {
      const idx = Math.max(0, queue.findIndex((x) => x.id === track.id));
      window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks: queue, i: idx, shuffle: false } }));
    }
  }

  async function onSave() {
    if (!me) {
      location.href = "/login";
      return;
    }
    const r = await fetch("/api/music/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: track.id }),
    });
    if (r.status === 401) { location.href = "/login"; return; }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setSaved(Boolean(j.saved));
      setSaveCount(j.saveCount ?? saveCount);
    }
  }

  async function onComment(e) {
    e.preventDefault();
    if (!me) { location.href = "/login"; return; }
    if (!text.trim()) return;
    setBusy(true);
    const r = await fetch("/api/music/comment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: track.id, text: text.trim() }),
    });
    setBusy(false);
    if (r.status === 401) { location.href = "/login"; return; }
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.id) {
      setComments((cur) => [j, ...cur]);
      setText("");
    }
  }

  async function onDeleteComment(id) {
    if (!confirm("حذف التعليق؟")) return;
    const r = await fetch("/api/music/comment?id=" + encodeURIComponent(id), { method: "DELETE" });
    if (r.ok) setComments((cur) => cur.filter((c) => c.id !== id));
  }

  async function onSaveLyrics() {
    const r = await fetch("/api/music", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: track.id, lyrics: draftLyrics }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setLyrics(draftLyrics);
      setEditingLyrics(false);
      setLyricsMsg("✅ تم حفظ كلمات الأغنية!");
      setTimeout(() => setLyricsMsg(""), 3000);
    } else {
      setLyricsMsg(j.error || "تعذر حفظ الكلمات");
    }
  }

  return (
    <div className="sp-page">
      <div className="row" style={{ marginTop: 0 }}>
        <Link href="/music" className="btn g s">← العودة للموسيقى</Link>
        {canManage && <Link href="/admin?tab=music" className="btn g s">⚙ إدارة الأغاني</Link>}
      </div>

      {/* Spotify-inspired Song Hero */}
      <div className="sp-hero">
        {track.cover && (
          <div className="sp-hero-bg" style={{ backgroundImage: `url(${track.cover})` }} aria-hidden="true" />
        )}
        <div className="sp-hero-shade" aria-hidden="true" />
        <div className="sp-hero-inner">
          <div className="sp-hero-art">
            <div className="sp-art" style={{ width: 170, height: 170, borderRadius: 16, fontSize: 54 }}>
              {track.cover ? <img src={track.cover} alt={track.title} /> : <span>{track.isVideo ? "🎬" : "♪"}</span>}
            </div>
          </div>
          <div className="sp-hero-meta">
            <span className="sp-pill">
              {track.isVideo ? "🎬 فيديو بصوت" : embed ? `🎧 ${embed.label}` : "🎵 مقطع صوتي"}
              {track.album ? ` • 💿 ${track.album}` : ""}
            </span>
            <h1 className="sp-title">{track.title}</h1>
            <p className="sp-sub">
              {track.artist || "Scarf Studio"}
              {track.sizeBytes > 0 ? ` • ${(track.sizeBytes / 1024 / 1024).toFixed(1)} MB` : ""}
              {` • ${saveCount} حفظ • ${comments.length} تعليق`}
            </p>
            <div className="sp-hero-actions">
              <button type="button" className="sp-play-big" onClick={onPlay} aria-label={isPlaying ? "إيقاف" : "تشغيل"}>
                {isPlaying ? "❚❚" : "▶"}
              </button>
              <button
                type="button"
                className={"btn s " + (saved ? "p" : "g")}
                onClick={onSave}
                style={{ borderColor: saved ? undefined : "var(--pink)" }}
              >
                {saved ? "💖 محفوظة" : "♡ حفظ الأغنية"} ({saveCount})
              </button>
              {canDownload && (
                <a href={track.url} download={track.title} target="_blank" rel="noopener noreferrer" className="btn g s">
                  ⬇ تنزيل
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Lyrics Section */}
      <section className="box sp-lyrics-box">
        <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
          <h3 style={{ margin: 0 }}>📜 كلمات الأغنية</h3>
          {canManage && !editingLyrics && (
            <button type="button" className="btn c s" onClick={() => { setDraftLyrics(lyrics); setEditingLyrics(true); }}>
              {lyrics.trim() ? "✏ تعديل الكلمات" : "➕ إضافة الكلمات"}
            </button>
          )}
        </div>
        {lyricsMsg && <p style={{ color: "var(--cyan)", fontSize: 13, margin: "6px 0" }}>{lyricsMsg}</p>}

        {editingLyrics ? (
          <div>
            <textarea
              style={{ width: "100%", marginTop: 8, lineHeight: 1.9, fontSize: 15 }}
              rows={10}
              placeholder="اكتب أو الصق كلمات الأغنية هنا (كل سطر في سطر)…"
              value={draftLyrics}
              onChange={(e) => setDraftLyrics(e.target.value)}
            />
            <div className="row">
              <button type="button" className="btn c s" onClick={onSaveLyrics}>💾 حفظ الكلمات</button>
              <button type="button" className="btn g s" onClick={() => setEditingLyrics(false)}>إلغاء</button>
            </div>
          </div>
        ) : lyrics.trim() ? (
          <div className="sp-lyrics-body">
            {lyrics.split("\n").map((line, i) => (
              <p key={i} className={line.trim() ? "sp-lyric-line" : "sp-lyric-gap"}>
                {line.trim() || "\u00A0"}
              </p>
            ))}
          </div>
        ) : (
          <p className="hint" style={{ margin: "10px 0 0" }}>
            لم تتم إضافة كلمات لهذه الأغنية بعد.{canManage ? " اضغط «➕ إضافة الكلمات» لإضافتها الآن." : ""}
          </p>
        )}
      </section>

      {/* Comments Section */}
      <section className="box">
        <h3 style={{ margin: "0 0 10px" }}>💬 التعليقات ({comments.length})</h3>
        {me ? (
          <form onSubmit={onComment} className="row" style={{ marginTop: 0 }}>
            <input
              style={{ flex: 1, minWidth: 180 }}
              maxLength={500}
              placeholder="اكتب رأيك في الأغنية…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn c s" disabled={busy || !text.trim()}>
              {busy ? "…" : "نشر"}
            </button>
          </form>
        ) : (
          <p className="hint" style={{ margin: "0 0 10px" }}>
            <Link href="/login" style={{ color: "var(--cyan)", fontWeight: 700 }}>سجّل الدخول</Link> لحفظ الأغنية وكتابة تعليق.
          </p>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
          {comments.map((c) => {
            const canDel = me && (me.id === c.userId || canManage || me.isAdmin);
            return (
              <div key={c.id} className="sp-comment">
                <Link href={`/u/${c.userId}`} className="av" style={{ width: 36, height: 36, fontSize: 14, marginInlineStart: 0, flexShrink: 0 }}>
                  {c.user?.photo ? <img src={c.user.photo} alt="" /> : (c.user?.name || "S")[0].toUpperCase()}
                </Link>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ margin: 0, gap: 8 }}>
                    <Link href={`/u/${c.userId}`} style={{ fontWeight: 700, color: "var(--cyan)", fontSize: 13 }}>
                      {c.user?.name || "عضو"} {c.user?.tier ? "👑" : ""}
                    </Link>
                    <span className="hint" style={{ fontSize: 11 }}>
                      {new Date(c.createdAt).toLocaleString("ar-EG")}
                    </span>
                  </div>
                  <p style={{ margin: "3px 0 0", fontSize: 14, lineHeight: 1.6, wordBreak: "break-word" }}>{c.text}</p>
                </div>
                {canDel && (
                  <button type="button" className="btn g s" style={{ color: "#ff8da1" }} onClick={() => onDeleteComment(c.id)}>
                    🗑
                  </button>
                )}
              </div>
            );
          })}
          {!comments.length && <p className="hint" style={{ margin: 0 }}>لا توجد تعليقات بعد — كن أول من يعلّق!</p>}
        </div>
      </section>
    </div>
  );
}
