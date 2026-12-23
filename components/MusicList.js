"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

function EqBars() {
  return (
    <span className="sp-eq" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function CoverArt({ src, title, size = 48, round = false, isVideo = false }) {
  const initials = (title || "♪").trim().slice(0, 1).toUpperCase();
  return (
    <div
      className="sp-art"
      style={{
        width: size,
        height: size,
        borderRadius: round ? "50%" : 10,
        fontSize: Math.max(15, Math.round(size * 0.36)),
      }}
    >
      {src ? (
        <img src={src} alt={title || ""} loading="lazy" />
      ) : (
        <span>{isVideo ? "🎬" : initials || "♪"}</span>
      )}
    </div>
  );
}

export default function MusicList({ tracks = [], admin = false, signedIn = false }) {
  const [q, setQ] = useState("");
  const [selectedAlbum, setSelectedAlbum] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [playerState, setPlayerState] = useState({ trackId: null, playing: false });
  const [savedMap, setSavedMap] = useState(() => {
    const m = {};
    for (const t of tracks) m[t.id] = { saved: Boolean(t.saved), count: t.saveCount || 0 };
    return m;
  });

  useEffect(() => {
    const h = (e) => {
      if (e.detail) {
        setPlayerState({
          trackId: e.detail.trackId || null,
          playing: Boolean(e.detail.playing),
        });
      }
    };
    window.addEventListener("scarf-player-state", h);
    return () => window.removeEventListener("scarf-player-state", h);
  }, []);

  const savedTotal = useMemo(
    () => Object.values(savedMap).filter((x) => x.saved).length,
    [savedMap]
  );

  const albums = useMemo(() => {
    const map = new Map();
    for (const t of tracks) {
      const name = (t.album || "").trim();
      if (!name) continue;
      if (!map.has(name)) {
        map.set(name, { name, cover: t.cover || "", artist: t.artist || "", count: 0 });
      }
      const entry = map.get(name);
      entry.count++;
      if (!entry.cover && t.cover) entry.cover = t.cover;
      if (!entry.artist && t.artist) entry.artist = t.artist;
    }
    return [...map.values()];
  }, [tracks]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return tracks.filter((t) => {
      if (onlySaved && !savedMap[t.id]?.saved) return false;
      if (selectedAlbum && (t.album || "").trim() !== selectedAlbum) return false;
      if (!s) return true;
      return (
        (t.title || "").toLowerCase().includes(s) ||
        (t.artist || "").toLowerCase().includes(s) ||
        (t.album || "").toLowerCase().includes(s)
      );
    });
  }, [tracks, q, selectedAlbum, onlySaved, savedMap]);

  const activeTrack =
    tracks.find((t) => t.id === playerState.trackId) ||
    filtered[0] ||
    tracks[0] ||
    null;

  const playFrom = (list, i, shuffle = false) => {
    if (!list.length) return;
    window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks: list, i, shuffle } }));
  };

  const togglePlay = (list, i) => {
    const target = list[i];
    if (!target) return;
    if (playerState.trackId === target.id) {
      window.dispatchEvent(new CustomEvent("scarf-player-toggle"));
    } else {
      playFrom(list, i, false);
    }
  };

  const shufflePlay = () => {
    if (!filtered.length) return;
    const idx = Math.floor(Math.random() * filtered.length);
    playFrom(filtered, idx, true);
  };

  async function toggleSave(t) {
    if (!signedIn) {
      location.href = "/login";
      return;
    }
    const r = await fetch("/api/music/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: t.id }),
    });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setSavedMap((cur) => ({
        ...cur,
        [t.id]: { saved: Boolean(j.saved), count: j.saveCount ?? cur[t.id]?.count ?? 0 },
      }));
    }
  }

  async function removeTrack(t) {
    if (!confirm(`حذف المقطع "${t.title}" نهائيًا؟`)) return;
    const r = await fetch("/api/music?id=" + encodeURIComponent(t.id), { method: "DELETE" });
    if (r.ok) location.reload();
  }

  return (
    <div className="sp-page">
      {/* Spotify-inspired Featured Hero */}
      <div className="sp-hero">
        {activeTrack?.cover && (
          <div className="sp-hero-bg" style={{ backgroundImage: `url(${activeTrack.cover})` }} aria-hidden="true" />
        )}
        <div className="sp-hero-shade" aria-hidden="true" />
        <div className="sp-hero-inner">
          <div className="sp-hero-art">
            <CoverArt src={activeTrack?.cover} title={activeTrack?.title} size={146} isVideo={activeTrack?.isVideo} />
          </div>
          <div className="sp-hero-meta">
            <span className="sp-pill">
              {onlySaved
                ? "💖 أغانيّ المحفوظة"
                : selectedAlbum
                ? "💿 ألبوم"
                : activeTrack?.id === playerState.trackId
                ? "🎧 يعمل الآن"
                : "🎵 مكتبة Scarf الموسيقية"}
            </span>
            <h1 className="sp-title">{onlySaved ? "المحفوظات" : selectedAlbum || activeTrack?.title || "موسيقى Scarf"}</h1>
            <p className="sp-sub">
              {onlySaved
                ? `${filtered.length} أغنية محفوظة في مكتبتك`
                : selectedAlbum
                ? `${filtered.length} مقطع في هذا الألبوم`
                : activeTrack
                ? `${activeTrack.artist || "Scarf Studio"}${activeTrack.album ? " • " + activeTrack.album : ""} • ${tracks.length} مقطع${albums.length ? ` • ${albums.length} ألبوم` : ""}`
                : "أغاني وشارات الأنمي المفضلة لديك بجودة عالية"}
            </p>
            <div className="sp-hero-actions">
              <button
                type="button"
                className="sp-play-big"
                disabled={!filtered.length}
                onClick={() => (playerState.trackId && filtered.some((x) => x.id === playerState.trackId) ? window.dispatchEvent(new CustomEvent("scarf-player-toggle")) : playFrom(filtered, 0))}
                aria-label="تشغيل"
              >
                {playerState.playing && filtered.some((x) => x.id === playerState.trackId) ? "❚❚" : "▶"}
              </button>
              <button type="button" className="btn g s" disabled={!filtered.length} onClick={shufflePlay}>
                🔀 عشوائي
              </button>
              {activeTrack && (
                <Link href={`/music/${activeTrack.id}`} className="btn g s">
                  📜 الكلمات والتعليقات
                </Link>
              )}
              {(selectedAlbum || onlySaved) && (
                <button type="button" className="btn g s" onClick={() => { setSelectedAlbum(""); setOnlySaved(false); }}>
                  عرض الكل
                </button>
              )}
              {admin && (
                <Link href="/admin?tab=music" className="btn c s">
                  ➕ إضافة صوت / ألبوم
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Album/Saved Filter */}
      <div className="sp-toolbar">
        <input
          className="sp-search"
          placeholder="🔍 ابحث عن أغنية، فنان، أو ألبوم…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="sp-chips">
          <button
            type="button"
            className={"sp-chip" + (!selectedAlbum && !onlySaved ? " on" : "")}
            onClick={() => { setSelectedAlbum(""); setOnlySaved(false); }}
          >
            الكل ({tracks.length})
          </button>
          <button
            type="button"
            className={"sp-chip" + (onlySaved ? " on" : "")}
            onClick={() => {
              if (!signedIn) { location.href = "/login"; return; }
              setOnlySaved(!onlySaved);
              setSelectedAlbum("");
            }}
          >
            💖 المحفوظات ({savedTotal})
          </button>
          {albums.map((al) => (
            <button
              type="button"
              key={al.name}
              className={"sp-chip" + (selectedAlbum === al.name ? " on" : "")}
              onClick={() => { setOnlySaved(false); setSelectedAlbum(selectedAlbum === al.name ? "" : al.name); }}
            >
              💿 {al.name} ({al.count})
            </button>
          ))}
        </div>
      </div>

      {/* Albums Shelf */}
      {albums.length > 0 && !selectedAlbum && !onlySaved && !q.trim() && (
        <section className="sp-section">
          <h3 className="sp-sec-title">💿 الألبومات</h3>
          <div className="sp-album-grid">
            {albums.map((al) => (
              <button
                key={al.name}
                type="button"
                className="sp-album-card"
                onClick={() => setSelectedAlbum(al.name)}
              >
                <div className="sp-album-cov">
                  {al.cover ? <img src={al.cover} alt={al.name} loading="lazy" /> : <span>💿</span>}
                  <span className="sp-album-play" aria-hidden="true">▶</span>
                </div>
                <b className="sp-album-name">{al.name}</b>
                <span className="hint" style={{ fontSize: 12 }}>
                  {al.artist ? `${al.artist} • ` : ""}{al.count} مقطع
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Spotify-style Tracklist */}
      <section className="sp-section">
        <h3 className="sp-sec-title">
          {onlySaved ? "💖 أغانيّ المحفوظة" : selectedAlbum ? `🎵 أغاني ألبوم «${selectedAlbum}»` : "🎧 المقاطع الصوتية"} ({filtered.length})
        </h3>
        {filtered.length > 0 ? (
          <div className="sp-list">
            <div className="sp-list-head">
              <span>#</span>
              <span>العنوان</span>
              <span className="sp-hide-sm">الألبوم</span>
              <span className="sp-hide-sm">التفاصيل</span>
              <span></span>
            </div>
            {filtered.map((t, i) => {
              const isCurrent = playerState.trackId === t.id;
              const isPlaying = isCurrent && playerState.playing;
              const sv = savedMap[t.id] || { saved: false, count: 0 };
              return (
                <div
                  key={t.id}
                  className={"sp-row" + (isCurrent ? " active" : "")}
                  onClick={() => togglePlay(filtered, i)}
                >
                  <span className="sp-idx">
                    {isPlaying ? <EqBars /> : <span className="sp-num">{i + 1}</span>}
                    <span className="sp-row-play">{isPlaying ? "❚❚" : "▶"}</span>
                  </span>
                  <div className="sp-track-main">
                    <CoverArt src={t.cover} title={t.title} size={46} isVideo={t.isVideo} />
                    <div className="sp-track-text">
                      <Link
                        href={`/music/${t.id}`}
                        className="sp-track-title"
                        onClick={(e) => e.stopPropagation()}
                        title="افتح الأغنية لمشاهدة الكلمات والتعليقات"
                      >
                        {t.title}
                        {t.hidden && <span className="tag bad" style={{ marginInlineStart: 6, fontSize: 10 }}>مخفي</span>}
                      </Link>
                      <span className="sp-track-artist">
                        {t.artist || "Scarf Studio"}
                        {t.hasLyrics ? " • 📜 كلمات" : ""}
                      </span>
                    </div>
                  </div>
                  <span className="sp-hide-sm sp-meta">{t.album || "—"}</span>
                  <span className="sp-hide-sm sp-meta">
                    {t.isVideo ? "🎬 فيديو" : "🎵 MP3"} • 💬 {t.commentCount || 0}
                  </span>
                  <div className="sp-row-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={"btn s " + (sv.saved ? "p" : "g")}
                      onClick={() => toggleSave(t)}
                      title={sv.saved ? "إزالة من المحفوظات" : "حفظ الأغنية"}
                      style={{ padding: "4px 9px" }}
                    >
                      {sv.saved ? "💖" : "♡"} {sv.count > 0 ? sv.count : ""}
                    </button>
                    <Link
                      href={`/music/${t.id}`}
                      className="btn s g"
                      title="الكلمات والتعليقات"
                      style={{ padding: "4px 9px" }}
                    >
                      📜
                    </Link>
                    {admin && (
                      <button type="button" className="btn s g" style={{ color: "#ff8da1", padding: "4px 9px" }} onClick={() => removeTrack(t)} title="حذف">
                        🗑
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="box" style={{ textAlign: "center", padding: "32px 16px" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>{onlySaved ? "💖" : "🎧"}</div>
            <p className="hint" style={{ margin: 0 }}>
              {onlySaved
                ? "لم تحفظ أي أغنية بعد — اضغط ♡ بجانب أي أغنية لحفظها هنا."
                : tracks.length
                ? "لا توجد نتائج تطابق بحثك."
                : "لا توجد مقاطع صوتية بعد."}
            </p>
            {admin && !tracks.length && (
              <Link href="/admin?tab=music" className="btn c s" style={{ marginTop: 12 }}>
                ➕ أضف أول أغنية أو ألبوم
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
