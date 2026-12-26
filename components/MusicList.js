"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLang } from "./LangProvider";
import { useConfirm } from "./ConfirmProvider";
import PosterBackdrop from "./PosterBackdrop";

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
        borderRadius: round ? "50%" : 12,
        fontSize: Math.max(15, Math.round(size * 0.36)),
      }}
    >
      {src ? (
        <img src={src} alt={title || ""} loading="lazy" draggable={false} />
      ) : (
        <span>{isVideo ? "🎬" : initials || "♪"}</span>
      )}
    </div>
  );
}

export default function MusicList({ tracks = [], albums = [], featuredAlbum = null, admin = false, signedIn = false }) {
  const { lang, t } = useLang();
  const { confirm: askConfirm } = useConfirm();
  const [q, setQ] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [playerState, setPlayerState] = useState({ trackId: null, playing: false });
  const [savedMap, setSavedMap] = useState(() => {
    const m = {};
    for (const tr of tracks) m[tr.id] = { saved: Boolean(tr.saved), count: tr.saveCount || 0 };
    return m;
  });
  const [savedAlbumsMap, setSavedAlbumsMap] = useState(() => {
    const m = {};
    for (const al of albums) m[al.id] = { saved: Boolean(al.saved), count: al.saveCount || 0 };
    if (featuredAlbum?.id) {
      m[featuredAlbum.id] = { saved: Boolean(featuredAlbum.saved), count: featuredAlbum.saveCount || 0 };
    }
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

  // Merge real DB albums with any legacy text-only albums from tracks
  const displayAlbums = useMemo(() => {
    if (featuredAlbum) return [];
    const list = albums.map((a) => ({
      id: a.id,
      href: `/music/album/${a.id}`,
      title: a.title,
      artist: a.artist || "",
      cover: a.cover || "",
      hidden: Boolean(a.hidden),
      trackCount: a.trackCount || tracks.filter((tr) => tr.albumId === a.id).length,
    }));
    const seenIds = new Set(list.map((a) => a.id));
    const seenTitles = new Set(list.map((a) => a.title.trim().toLowerCase()));
    const legacy = new Map();
    for (const tr of tracks) {
      if (tr.albumId && seenIds.has(tr.albumId)) continue;
      const nm = (tr.album || "").trim();
      if (!nm || seenTitles.has(nm.toLowerCase())) continue;
      if (!legacy.has(nm)) {
        legacy.set(nm, { id: `legacy:${nm}`, href: null, title: nm, artist: tr.artist || "", cover: tr.cover || "", hidden: false, trackCount: 0 });
      }
      legacy.get(nm).trackCount++;
    }
    return [...list, ...legacy.values()];
  }, [albums, tracks, featuredAlbum]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return tracks.filter((tr) => {
      if (onlySaved && !savedMap[tr.id]?.saved) return false;
      if (!s) return true;
      return (
        (tr.title || "").toLowerCase().includes(s) ||
        (tr.artist || "").toLowerCase().includes(s) ||
        (tr.album || "").toLowerCase().includes(s)
      );
    });
  }, [tracks, q, onlySaved, savedMap]);

  const activeTrack =
    tracks.find((tr) => tr.id === playerState.trackId) ||
    filtered[0] ||
    tracks[0] ||
    null;

  const heroCover = featuredAlbum?.cover || activeTrack?.cover || "";
  const heroTitle = featuredAlbum?.title || activeTrack?.title || (lang === "en" ? "Scarf Music" : "موسيقى Scarf");
  const heroMeta = featuredAlbum
    ? `${featuredAlbum.artist ? featuredAlbum.artist + " • " : ""}${tracks.length} ${lang === "en" ? "tracks" : "مقطع"}`
    : activeTrack
    ? `${activeTrack.artist || "Scarf Studio"}`
    : lang === "en"
    ? "Your favorite anime soundtracks & dubs"
    : "أغاني وشارات الأنمي المفضلة لديك بجودة عالية";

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

  const playAlbumDirect = (e, album) => {
    e.preventDefault();
    e.stopPropagation();
    const list = tracks.filter((tr) => (album.href ? tr.albumId === album.id : tr.album === album.title));
    if (list.length) playFrom(list, 0, false);
    else if (album.href) location.href = album.href;
  };

  async function toggleSaveAlbum(e, albumId) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!albumId || String(albumId).startsWith("legacy:")) return;
    if (!signedIn) {
      location.href = "/login";
      return;
    }
    const r = await fetch("/api/albums/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ albumId }),
    });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setSavedAlbumsMap((cur) => ({
        ...cur,
        [albumId]: { saved: Boolean(j.saved), count: j.saveCount ?? cur[albumId]?.count ?? 0 },
      }));
    }
  }

  async function toggleSave(tr) {
    if (!signedIn) {
      location.href = "/login";
      return;
    }
    const r = await fetch("/api/music/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: tr.id }),
    });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setSavedMap((cur) => ({
        ...cur,
        [tr.id]: { saved: Boolean(j.saved), count: j.saveCount ?? cur[tr.id]?.count ?? 0 },
      }));
    }
  }

  async function removeTrack(tr) {
    const ok = await askConfirm({
      title: lang === "en" ? "Delete Track" : "حذف المقطع الصوتي",
      message: lang === "en" ? "This track will be deleted permanently." : "سيتم حذف هذا المقطع نهائيًا.",
      detail: tr.title,
      danger: true,
      confirmText: lang === "en" ? "Delete" : "حذف المقطع",
      cancelText: lang === "en" ? "Cancel" : "إلغاء",
    });
    if (!ok) return;
    const r = await fetch("/api/music?id=" + encodeURIComponent(tr.id), { method: "DELETE" });
    if (r.ok) location.reload();
  }

  return (
    <div className="sp-page">
      <PosterBackdrop src={heroCover} />
      {/* Polished Hero Banner */}
      <div className="sp-hero">
        {heroCover && (
          <div className="sp-hero-bg" style={{ backgroundImage: `url(${heroCover})` }} aria-hidden="true" />
        )}
        <div className="sp-hero-shade" aria-hidden="true" />
        <div className="sp-hero-inner">
          <div className="sp-hero-art">
            <CoverArt src={heroCover} title={heroTitle} size={146} isVideo={!featuredAlbum && activeTrack?.isVideo} />
          </div>
          <div className="sp-hero-meta">
            <span className="sp-pill">
              {featuredAlbum
                ? `💿 ${lang === "en" ? "Album" : "ألبوم"}`
                : onlySaved
                ? `💖 ${t.saved}`
                : activeTrack?.id === playerState.trackId
                ? `🎧 ${lang === "en" ? "Now Playing" : "يعمل الآن"}`
                : `🎵 ${lang === "en" ? "Scarf Music Library" : "مكتبة Scarf الموسيقية"}`}
            </span>
            <h1 className="sp-title">{onlySaved ? t.saved : heroTitle}</h1>
            <p className="sp-sub">
              <span>{onlySaved ? `${filtered.length} ${lang === "en" ? "saved tracks" : "أغنية محفوظة"}` : heroMeta}</span>
              {!featuredAlbum && !onlySaved && tracks.length > 0 && (
                <span> • {tracks.length} {lang === "en" ? "tracks" : "مقطع"}{displayAlbums.length > 0 ? ` • ${displayAlbums.length} ${lang === "en" ? "albums" : "ألبوم"}` : ""}</span>
              )}
            </p>
            {featuredAlbum?.description && (
              <p className="hint" style={{ margin: 0, maxWidth: 520 }}>{featuredAlbum.description}</p>
            )}
            <div className="sp-hero-actions">
              <button
                type="button"
                className="sp-play-big"
                disabled={!filtered.length}
                onClick={() =>
                  playerState.trackId && filtered.some((x) => x.id === playerState.trackId)
                    ? window.dispatchEvent(new CustomEvent("scarf-player-toggle"))
                    : playFrom(filtered, 0)
                }
                aria-label="Play"
              >
                {playerState.playing && filtered.some((x) => x.id === playerState.trackId) ? "❚❚" : "▶"}
              </button>
              <button type="button" className="btn g s" disabled={!filtered.length} onClick={shufflePlay}>
                🔀 {lang === "en" ? "Shuffle" : "عشوائي"}
              </button>
              {featuredAlbum?.id && (
                <button
                  type="button"
                  className={"btn s " + (savedAlbumsMap[featuredAlbum.id]?.saved ? "p" : "g")}
                  onClick={(e) => toggleSaveAlbum(e, featuredAlbum.id)}
                >
                  {savedAlbumsMap[featuredAlbum.id]?.saved ? "💖 محفوظ في قائمتي" : "♡ حفظ الألبوم"}
                  {savedAlbumsMap[featuredAlbum.id]?.count > 0 ? ` (${savedAlbumsMap[featuredAlbum.id].count})` : ""}
                </button>
              )}
              {activeTrack && !featuredAlbum && (
                <Link href={`/music/${activeTrack.id}`} className="btn g s">
                  📜 {lang === "en" ? "Lyrics & Comments" : "الكلمات والتعليقات"}
                </Link>
              )}
              {admin && (
                <Link href="/admin?tab=music" className="btn c s">
                  ➕ {lang === "en" ? "Add Track / Album" : "إضافة صوت / ألبوم"}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Clean Toolbar */}
      <div className="sp-toolbar">
        <input
          className="sp-search"
          placeholder={lang === "en" ? "🔍 Search song, artist, or album…" : "🔍 ابحث عن أغنية، فنان، أو ألبوم…"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="sp-chips">
          <button
            type="button"
            className={"sp-chip" + (!onlySaved ? " on" : "")}
            onClick={() => setOnlySaved(false)}
          >
            {t.all} ({tracks.length})
          </button>
          <button
            type="button"
            className={"sp-chip" + (onlySaved ? " on" : "")}
            onClick={() => {
              if (!signedIn) { location.href = "/login"; return; }
              setOnlySaved(!onlySaved);
            }}
          >
            💖 {t.saved} ({savedTotal})
          </button>
        </div>
      </div>

      {/* Albums Shelf */}
      {displayAlbums.length > 0 && !onlySaved && !q.trim() && (
        <section className="sp-section">
          <div className="row" style={{ justifyContent: "space-between", margin: 0 }}>
            <h3 className="sp-sec-title">💿 {t.albums} ({displayAlbums.length})</h3>
            {admin && (
              <Link href="/admin?tab=music" className="btn g s" style={{ fontSize: 12 }}>
                + {lang === "en" ? "New Album" : "ألبوم جديد"}
              </Link>
            )}
          </div>
          <div className="sp-album-grid">
            {displayAlbums.map((al) => {
              const inner = (
                <>
                  <div className="sp-album-cov">
                    {al.cover ? <img src={al.cover} alt={al.title} loading="lazy" draggable={false} /> : <span>💿</span>}
                    {al.href && (
                      <button
                        type="button"
                        className={"sp-album-save" + (savedAlbumsMap[al.id]?.saved ? " liked" : "")}
                        onClick={(e) => toggleSaveAlbum(e, al.id)}
                        title={savedAlbumsMap[al.id]?.saved ? "إزالة من قائمتي" : "حفظ الألبوم في قائمتي"}
                        aria-label="Save Album"
                      >
                        {savedAlbumsMap[al.id]?.saved ? "💖" : "♡"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="sp-album-play"
                      onClick={(e) => playAlbumDirect(e, al)}
                      aria-label="Play Album"
                    >
                      ▶
                    </button>
                  </div>
                  <b className="sp-album-name">
                    {al.title} {al.hidden && <span className="tag bad" style={{ fontSize: 10 }}>مخفي</span>}
                  </b>
                  <span className="hint" style={{ fontSize: 12 }}>
                    {al.artist ? `${al.artist} • ` : ""}{al.trackCount} {lang === "en" ? "tracks" : "أغنية"}
                  </span>
                </>
              );
              return al.href ? (
                <Link key={al.id} href={al.href} className="sp-album-card">
                  {inner}
                </Link>
              ) : (
                <div key={al.id} className="sp-album-card" onClick={() => setQ(al.title)}>
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tracklist Table */}
      <section className="sp-section">
        <h3 className="sp-sec-title">
          {onlySaved ? `💖 ${t.saved}` : `🎧 ${t.tracks}`} ({filtered.length})
        </h3>
        {filtered.length > 0 ? (
          <div className="sp-list">
            <div className="sp-list-head">
              <span>#</span>
              <span>{lang === "en" ? "Title" : "العنوان"}</span>
              <span className="sp-hide-sm">{lang === "en" ? "Album" : "الألبوم"}</span>
              <span className="sp-hide-sm">{lang === "en" ? "Info" : "التفاصيل"}</span>
              <span style={{ textAlign: "end" }}>{lang === "en" ? "Actions" : "إجراءات"}</span>
            </div>
            {filtered.map((tr, i) => {
              const isCurrent = playerState.trackId === tr.id;
              const isPlaying = isCurrent && playerState.playing;
              const sv = savedMap[tr.id] || { saved: false, count: 0 };
              return (
                <div
                  key={tr.id}
                  className={"sp-row" + (isCurrent ? " active" : "")}
                  onClick={() => togglePlay(filtered, i)}
                >
                  <span className="sp-idx">
                    {isPlaying ? <EqBars /> : <span className="sp-num">{i + 1}</span>}
                    <span className="sp-row-play">{isPlaying ? "❚❚" : "▶"}</span>
                  </span>
                  <div className="sp-track-main">
                    <CoverArt src={tr.cover} title={tr.title} size={46} isVideo={tr.isVideo} />
                    <div className="sp-track-text">
                      <Link
                        href={`/music/${tr.id}`}
                        className="sp-track-title"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {tr.title}
                        {tr.hidden && <span className="tag bad" style={{ marginInlineStart: 6, fontSize: 10 }}>مخفي</span>}
                      </Link>
                      <span className="sp-track-artist">
                        <bdi>{tr.artist || "Scarf Studio"}</bdi>
                        {tr.hasLyrics ? ` • 📜 ${lang === "en" ? "Lyrics" : "كلمات"}` : ""}
                      </span>
                    </div>
                  </div>
                  <span className="sp-hide-sm sp-meta">
                    {tr.albumId ? (
                      <Link href={`/music/album/${tr.albumId}`} onClick={(e) => e.stopPropagation()} style={{ color: "var(--cyan)" }}>
                        💿 {tr.album || "—"}
                      </Link>
                    ) : (
                      tr.album || "—"
                    )}
                  </span>
                  <span className="sp-hide-sm sp-meta" dir="ltr" style={{ textAlign: lang === "en" ? "left" : "right" }}>
                    {tr.isVideo ? "🎬 Video" : "🎵 MP3"} • 💬 {tr.commentCount || 0}
                  </span>
                  <div className="sp-row-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={"sp-act-btn" + (sv.saved ? " liked" : "")}
                      onClick={() => toggleSave(tr)}
                      title={sv.saved ? (lang === "en" ? "Unsave" : "إزالة من المحفوظات") : (lang === "en" ? "Save" : "حفظ الأغنية")}
                    >
                      <span>{sv.saved ? "💖" : "♡"}</span>
                      {sv.count > 0 && <b className="sp-act-num">{sv.count}</b>}
                    </button>
                    <Link
                      href={`/music/${tr.id}`}
                      className="sp-act-btn"
                      title={lang === "en" ? "Lyrics & Comments" : "الكلمات والتعليقات"}
                    >
                      📜
                    </Link>
                    {admin && (
                      <button type="button" className="sp-act-btn del" onClick={() => removeTrack(tr)} title={lang === "en" ? "Delete" : "حذف"}>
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
                ? lang === "en"
                  ? "No saved songs yet. Tap ♡ next to any song to save it."
                  : "لم تحفظ أي أغنية بعد — اضغط ♡ بجانب أي أغنية لحفظها هنا."
                : tracks.length
                ? lang === "en"
                  ? "No matching tracks."
                  : "لا توجد نتائج تطابق بحثك."
                : lang === "en"
                ? "No tracks uploaded yet."
                : "لا توجد مقاطع صوتية بعد."}
            </p>
            {admin && !tracks.length && (
              <Link href="/admin?tab=music" className="btn c s" style={{ marginTop: 12 }}>
                ➕ {lang === "en" ? "Add first song or album" : "أضف أول أغنية أو ألبوم"}
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
