"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  activeLyricIndex,
  formatLrcStamp,
  formatTime,
  getEmbedInfo,
  lyricSeekTime,
  parseLyricsLines,
} from "@/lib/music.mjs";

export default function TrackDetailClient({ track, queue, me, canManage, initialSaved, initialSaveCount, initialComments }) {
  const [saved, setSaved] = useState(Boolean(initialSaved));
  const [saveCount, setSaveCount] = useState(initialSaveCount || 0);
  const [comments, setComments] = useState(initialComments || []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [playerState, setPlayerState] = useState({ trackId: null, playing: false, curTime: 0, duration: 0 });

  const [lyrics, setLyrics] = useState(track.lyrics || "");
  const [editingLyrics, setEditingLyrics] = useState(false);
  const [draftLyrics, setDraftLyrics] = useState(track.lyrics || "");
  const [lyricsMsg, setLyricsMsg] = useState("");
  const [fullLyrics, setFullLyrics] = useState(false);
  const [userScrolling, setUserScrolling] = useState(false);
  const [lyStyle, setLyStyle] = useState("drop"); // drop | shimmer | cinema | glow

  useEffect(() => {
    try {
      const savedStyle = localStorage.getItem("scarf_lyrics_style");
      if (["drop", "shimmer", "cinema", "glow"].includes(savedStyle)) setLyStyle(savedStyle);
    } catch {}
  }, []);

  const pickLyStyle = (st) => {
    setLyStyle(st);
    try { localStorage.setItem("scarf_lyrics_style", st); } catch {}
  };

  const stageRef = useRef(null);
  const lineRefs = useRef([]);
  const draftRef = useRef(null);
  const scrollTimerRef = useRef(null);

  const isCurrent = playerState.trackId === track.id;
  const isPlaying = isCurrent && playerState.playing;
  const embed = getEmbedInfo(track.url);
  const canDownload = !embed && (track.url?.startsWith("/api/music/stream/") || /^https?:\/\//i.test(track.url || ""));

  const parsed = useMemo(() => parseLyricsLines(lyrics), [lyrics]);
  const activeIdx = useMemo(() => {
    if (!isCurrent) return -1;
    return activeLyricIndex(parsed, playerState.curTime, playerState.duration);
  }, [parsed, isCurrent, playerState.curTime, playerState.duration]);

  useEffect(() => {
    const h = (e) => {
      if (e.detail) {
        setPlayerState({
          trackId: e.detail.trackId || null,
          playing: Boolean(e.detail.playing),
          curTime: Number(e.detail.curTime) || 0,
          duration: Number(e.detail.duration) || 0,
        });
      }
    };
    window.addEventListener("scarf-player-state", h);
    window.dispatchEvent(new CustomEvent("scarf-player-request-state"));
    return () => window.removeEventListener("scarf-player-state", h);
  }, []);

  // ESC closes fullscreen lyrics
  useEffect(() => {
    if (!fullLyrics) return;
    const onKey = (e) => { if (e.key === "Escape") setFullLyrics(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [fullLyrics]);

  // Smoothly auto-scroll active lyric line to the vertical center (Spotify style!)
  useEffect(() => {
    if (activeIdx < 0 || editingLyrics || userScrolling) return;
    const container = stageRef.current;
    const el = lineRefs.current[activeIdx];
    if (!container || !el) return;
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  }, [activeIdx, editingLyrics, fullLyrics, userScrolling]);

  function onStageUserScroll() {
    setUserScrolling(true);
    clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => setUserScrolling(false), 3000);
  }

  function onPlay() {
    if (isCurrent) {
      window.dispatchEvent(new CustomEvent("scarf-player-toggle"));
    } else {
      const idx = Math.max(0, queue.findIndex((x) => x.id === track.id));
      window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks: queue, i: idx, shuffle: false } }));
    }
  }

  function onLineClick(idx) {
    if (embed) return;
    if (!isCurrent) {
      const qIdx = Math.max(0, queue.findIndex((x) => x.id === track.id));
      window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks: queue, i: qIdx, shuffle: false } }));
      if (parsed.synced) {
        setTimeout(() => {
          const time = lyricSeekTime(parsed, idx, playerState.duration);
          window.dispatchEvent(new CustomEvent("scarf-player-seek", { detail: { time, autoplay: true } }));
        }, 450);
      }
      return;
    }
    const time = lyricSeekTime(parsed, idx, playerState.duration);
    setUserScrolling(false);
    window.dispatchEvent(new CustomEvent("scarf-player-seek", { detail: { time, autoplay: true } }));
  }

  function insertTimestampAtCursor() {
    const stamp = formatLrcStamp(isCurrent ? playerState.curTime : 0) + " ";
    const ta = draftRef.current;
    if (!ta) {
      setDraftLyrics((cur) => cur + (cur.endsWith("\n") || !cur ? "" : "\n") + stamp);
      return;
    }
    const pos = ta.selectionStart ?? draftLyrics.length;
    const lineStart = draftLyrics.lastIndexOf("\n", Math.max(0, pos - 1)) + 1;
    const next = draftLyrics.slice(0, lineStart) + stamp + draftLyrics.slice(lineStart);
    setDraftLyrics(next);
    setTimeout(() => {
      ta.focus();
      const nextLine = next.indexOf("\n", lineStart + stamp.length);
      const jump = nextLine >= 0 ? nextLine + 1 : next.length;
      ta.setSelectionRange(jump, jump);
    }, 0);
  }

  async function onSave() {
    if (!me) { location.href = "/login"; return; }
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

  const lyricsStage = (
    <section className={`sp-lyrics-stage fx-${lyStyle}${fullLyrics ? " full" : ""}${isPlaying ? " is-playing" : ""}`}>
      {track.cover && (
        <div className="sp-ly-bg" style={{ backgroundImage: `url(${track.cover})` }} aria-hidden="true" />
      )}
      <div className="sp-ly-orb a" aria-hidden="true" />
      <div className="sp-ly-orb b" aria-hidden="true" />
      <div className="sp-ly-orb c" aria-hidden="true" />
      <div className="sp-ly-tint" aria-hidden="true" />

      <div className="sp-ly-top">
        <div className="row" style={{ margin: 0, gap: 8 }}>
          <b style={{ fontSize: fullLyrics ? 16 : 15 }}>📜 {fullLyrics ? track.title : "كلمات الأغنية"}</b>
          {isPlaying && (
            <span className="sp-ly-wave" aria-hidden="true">
              <i /><i /><i /><i /><i />
            </span>
          )}
          {parsed.lines.length > 0 && (
            <span className="sp-ly-badge">
              {parsed.synced ? "● متزامنة بالوقت" : "● تمرير تلقائي متناغم"}
            </span>
          )}
          {isCurrent && playerState.duration > 0 && (
            <span className="hint" style={{ fontSize: 12, direction: "ltr" }}>
              {formatTime(playerState.curTime)} / {formatTime(playerState.duration)}
            </span>
          )}
        </div>

        <div className="row" style={{ margin: 0, gap: 6 }}>
          {parsed.lines.length > 0 && !editingLyrics && (
            <div className="sp-fx-pills" role="group" aria-label="حركة الكلمات">
              {[
                ["drop", "⬇ سقوط"],
                ["shimmer", "✨ لمعان"],
                ["cinema", "🎬 سينما"],
                ["glow", "💫 توهج"],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  className={"sp-fx-pill" + (lyStyle === k ? " on" : "")}
                  onClick={() => pickLyStyle(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
          {fullLyrics && (
            <button type="button" className="sp-play-btn" style={{ width: 34, height: 34, fontSize: 13 }} onClick={onPlay} title="تشغيل/إيقاف">
              {isPlaying ? "❚❚" : "▶"}
            </button>
          )}
          {canManage && !editingLyrics && !fullLyrics && (
            <button type="button" className="btn c s" onClick={() => { setDraftLyrics(lyrics); setEditingLyrics(true); }}>
              {lyrics.trim() ? "✏ تعديل الكلمات" : "➕ إضافة الكلمات"}
            </button>
          )}
          {parsed.lines.length > 0 && !editingLyrics && (
            <button
              type="button"
              className="btn g s"
              onClick={() => setFullLyrics((v) => !v)}
              title={fullLyrics ? "الخروج من ملء الشاشة" : "ملء الشاشة زي Spotify"}
            >
              {fullLyrics ? "✕ خروج" : "⛶ ملء الشاشة"}
            </button>
          )}
        </div>
      </div>

      {lyricsMsg && <p style={{ position: "relative", zIndex: 2, color: "var(--cyan)", fontSize: 13, margin: "6px 16px 0" }}>{lyricsMsg}</p>}

      {editingLyrics ? (
        <div style={{ position: "relative", zIndex: 2, padding: 16 }}>
          <div className="row" style={{ marginTop: 0, marginBottom: 8 }}>
            <button type="button" className="btn p s" onClick={insertTimestampAtCursor}>
              ⏱ أضف وقت اللحظة الحالية ({formatLrcStamp(isCurrent ? playerState.curTime : 0)})
            </button>
            <button type="button" className="btn g s" onClick={onPlay}>
              {isPlaying ? "❚❚ إيقاف" : "▶ تشغيل للمزامنة"}
            </button>
          </div>
          <p className="hint" style={{ margin: "0 0 6px", fontSize: 12 }}>
            تقدر تكتب الكلمات عادي (وهتتحرك تلقائيًا مع وقت الأغنية!) أو تضغط زر <b>«⏱ أضف وقت اللحظة الحالية»</b> عشان تعمل مزامنة دقيقة بالملّي ثانية زي Spotify.
          </p>
          <textarea
            ref={draftRef}
            style={{ width: "100%", lineHeight: 1.9, fontSize: 15 }}
            rows={11}
            dir="auto"
            placeholder={"مثال:\n[00:12.00] السطر الأول\n[00:16.50] السطر الثاني\nأو اكتب الكلمات مباشرةً بدون وقت…"}
            value={draftLyrics}
            onChange={(e) => setDraftLyrics(e.target.value)}
          />
          <div className="row">
            <button type="button" className="btn c s" onClick={onSaveLyrics}>💾 حفظ الكلمات</button>
            <button type="button" className="btn g s" onClick={() => setEditingLyrics(false)}>إلغاء</button>
          </div>
        </div>
      ) : parsed.lines.length > 0 ? (
        <div
          ref={stageRef}
          className="sp-ly-scroll"
          onWheel={onStageUserScroll}
          onTouchMove={onStageUserScroll}
        >
          <div className="sp-ly-pad" aria-hidden="true" />
          {parsed.lines.map((line, i) => {
            if (!line.text.trim()) {
              return <div key={i} className="sp-ly-gap" aria-hidden="true" />;
            }
            const isActive = i === activeIdx;
            const isPast = activeIdx >= 0 && i < activeIdx;
            const dist = activeIdx >= 0 ? Math.abs(i - activeIdx) : 0;
            const stateCls = isActive
              ? " active"
              : isPast
              ? (dist === 1 ? " past near" : " past")
              : activeIdx >= 0
              ? (dist === 1 ? " next near" : dist >= 4 ? " next far" : " next")
              : "";
            return (
              <p
                key={i}
                ref={(el) => { lineRefs.current[i] = el; }}
                dir="auto"
                onClick={() => onLineClick(i)}
                className={"sp-ly-line no-sel" + stateCls}
                title={embed ? undefined : "اضغط للانتقال لهذا السطر"}
              >
                <span className="sp-ly-text">{line.text}</span>
              </p>
            );
          })}
          <div className="sp-ly-pad" aria-hidden="true" />
        </div>
      ) : (
        <div style={{ position: "relative", zIndex: 2, padding: "28px 16px", textAlign: "center" }}>
          <p className="hint" style={{ margin: 0 }}>
            لم تتم إضافة كلمات لهذه الأغنية بعد.{canManage ? " اضغط «➕ إضافة الكلمات» لإضافتها الآن." : ""}
          </p>
        </div>
      )}
      {isCurrent && playerState.duration > 0 && (
        <div className="sp-ly-prog" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (playerState.curTime / playerState.duration) * 100)}%` }} />
        </div>
      )}
    </section>
  );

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
              {parsed.lines.length > 0 && (
                <button type="button" className="btn c s" onClick={() => { if (!isCurrent) onPlay(); setFullLyrics(true); }}>
                  ⛶ عرض الكلمات كاملة
                </button>
              )}
              {canDownload && (
                <a href={track.url} download={track.title} target="_blank" rel="noopener noreferrer" className="btn g s">
                  ⬇ تنزيل
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Synced Scrolling Lyrics Stage */}
      {lyricsStage}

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
