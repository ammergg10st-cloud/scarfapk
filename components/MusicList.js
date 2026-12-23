"use client";
import { useEffect, useMemo, useState } from "react";
import { formatTime, parseAudioSource } from "@/lib/media.mjs";

export default function MusicList({ tracks, admin }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [ps, setPs] = useState(() => (typeof window !== "undefined" ? window.__scarfPlayerState || null : null));

  useEffect(() => {
    const onState = (e) => setPs(e.detail);
    window.addEventListener("scarf-player-state", onState);
    if (typeof window !== "undefined" && window.__scarfPlayerState) {
      setPs(window.__scarfPlayerState);
    }
    return () => window.removeEventListener("scarf-player-state", onState);
  }, []);

  const cmd = (detail) => window.dispatchEvent(new CustomEvent("scarf-player-cmd", { detail }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      const src = parseAudioSource(t.url);
      if (filter === "audio" && src.kind !== "audio") return false;
      if (filter === "video" && src.kind !== "video" && src.kind !== "iframe") return false;
      if (!q) return true;
      return (t.title || "").toLowerCase().includes(q) || (t.artist || "").toLowerCase().includes(q);
    });
  }, [tracks, search, filter]);

  const playFromList = (trackId) => {
    const idx = filtered.findIndex((x) => x.id === trackId);
    if (idx === -1) return;
    if (ps?.track?.id === trackId && ps.sourceKind !== "iframe") {
      cmd({ type: "toggle" });
      return;
    }
    window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks: filtered, i: idx } }));
  };

  const active = ps?.track || tracks[0] || null;
  const activeSrc = parseAudioSource(active?.url);
  const isCurrentActive = Boolean(active && ps?.track?.id === active.id);
  const isPlaying = Boolean(isCurrentActive && ps?.playing);
  const pct = isCurrentActive && ps?.duration > 0 ? Math.min(100, (ps.currentTime / ps.duration) * 100) : 0;

  return (
    <div>
      {/* Spotify-style Hero Now Playing Card */}
      {active ? (
        <div className="sp-hero">
          <div className={"sp-art" + (isPlaying ? " spin" : "")}>
            {active.cover ? (
              <img src={active.cover} alt={active.title} />
            ) : (
              <span className="sp-disc">{activeSrc.kind === "video" ? "🎬" : "💿"}</span>
            )}
          </div>
          <div className="sp-meta">
            <div className="row" style={{ margin: 0, gap: 6 }}>
              <span className="tag ok">{isCurrentActive ? (isPlaying ? "● يعمل الآن" : "متوقف مؤقتًا") : "🎵 مقترح لك"}</span>
              <span className="tag gold">{activeSrc.label || "MP3 / صوت"}</span>
              {active.hidden && <span className="tag bad">مخفي</span>}
            </div>
            <h1>{active.title}</h1>
            <span className="hint" style={{ fontSize: 15 }}>
              {active.artist || "Scarf Anime Dubbing Studio"}
            </span>

            {isCurrentActive && ps?.error && <div className="sp-err">⚠ {ps.error}</div>}

            {isCurrentActive && ps?.sourceKind !== "iframe" && (
              <div className="sp-seek-wrap">
                <span className="mp-time">{formatTime(ps?.currentTime || 0)}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  value={pct}
                  onChange={(e) => cmd({ type: "seek", pct: Number(e.target.value) })}
                />
                <span className="mp-time">{formatTime(ps?.duration || 0)}</span>
              </div>
            )}

            <div className="sp-ctrl-row">
              <button
                className="sp-big-play"
                onClick={() => {
                  if (isCurrentActive && ps?.sourceKind !== "iframe") {
                    cmd({ type: "toggle" });
                  } else {
                    const idx = tracks.findIndex((x) => x.id === active.id);
                    window.dispatchEvent(new CustomEvent("scarf-play", { detail: { tracks, i: idx >= 0 ? idx : 0 } }));
                  }
                }}
                title={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
              >
                {isPlaying ? "⏸" : "▶"}
              </button>
              <button className="mp-ic" onClick={() => cmd({ type: "prev" })} title="السابق">⏮</button>
              <button className="mp-ic" onClick={() => cmd({ type: "next" })} title="التالي">⏭</button>
              <button className={"mp-ic" + (ps?.shuffle ? " on" : "")} onClick={() => cmd({ type: "shuffle" })} title="تشغيل عشوائي">🔀</button>
              <button className={"mp-ic" + (ps?.repeat ? " on" : "")} onClick={() => cmd({ type: "repeat" })} title="تكرار">🔁</button>
              {isPlaying && (
                <span className="sp-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="box" style={{ textAlign: "center", padding: "36px 18px" }}>
          <div style={{ fontSize: 48 }}>🎧</div>
          <h3 style={{ margin: "6px 0" }}>مكتبة Scarf الموسيقية فارغة حاليًا</h3>
          <p className="hint" style={{ margin: 0 }}>
            أضف أول أغنية أو ألبوم بصورة غلاف من لوحة الإدارة → تبويب الموسيقى.
          </p>
        </div>
      )}

      {/* Search & Filter Controls */}
      {tracks.length > 0 && (
        <div className="row" style={{ marginBottom: 14 }}>
          <input
            style={{ flex: 1, minWidth: 180 }}
            placeholder="🔍 ابحث عن أغنية أو فنان / أنمي…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {[["all", `الكل (${tracks.length})`], ["audio", "🎵 صوت MP3"], ["video", "🎬 فيديو / روابط"]].map(([k, l]) => (
            <button key={k} className={"btn s " + (filter === k ? "c" : "g")} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>
      )}

      {/* Spotify Album Cover Grid */}
      {filtered.length > 0 && (
        <>
          <div className="sec-h" style={{ marginTop: 8 }}>
            <h2>💿 الألبومات والمقاطع</h2>
            <span className="hint">{filtered.length} مقطع</span>
          </div>
          <div className="sp-grid">
            {filtered.map((t) => {
              const src = parseAudioSource(t.url);
              const on = ps?.track?.id === t.id;
              return (
                <div key={t.id} className={"sp-card" + (on ? " on" : "")} onClick={() => playFromList(t.id)}>
                  <div className="sp-card-cov">
                    {t.cover ? <img src={t.cover} alt={t.title} /> : src.kind === "video" ? "🎬" : "♪"}
                    <button
                      type="button"
                      className="sp-card-play"
                      onClick={(e) => {
                        e.stopPropagation();
                        playFromList(t.id);
                      }}
                    >
                      {on && ps?.playing ? "⏸" : "▶"}
                    </button>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ display: "block", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.title}
                    </b>
                    <span className="hint" style={{ display: "block", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.artist || src.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Numbered Spotify Tracklist */}
      {filtered.length > 0 && (
        <>
          <div className="sec-h">
            <h2>📜 قائمة التشغيل</h2>
          </div>
          <div className="sp-list">
            {filtered.map((t, i) => {
              const src = parseAudioSource(t.url);
              const on = ps?.track?.id === t.id;
              const playingThis = on && ps?.playing;
              return (
                <div key={t.id} className={"sp-row" + (on ? " on" : "")} onClick={() => playFromList(t.id)}>
                  <div className="sp-num">
                    {playingThis ? (
                      <span className="sp-eq" aria-hidden="true"><i /><i /><i /></span>
                    ) : (
                      i + 1
                    )}
                  </div>
                  <div className="sp-thumb">
                    {t.cover ? <img src={t.cover} alt={t.title} /> : src.kind === "video" ? "🎬" : "♪"}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ display: "block", fontSize: 14, color: on ? "#1ed760" : "var(--tx)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.title} {t.hidden && <span className="tag bad" style={{ fontSize: 10 }}>مخفي</span>}
                    </b>
                    <span className="hint" style={{ display: "block", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.artist || "Scarf Studio"}
                    </span>
                  </div>
                  <span className="tag" style={{ fontSize: 11 }}>{src.label || "MP3"}</span>
                  {admin && (
                    <button
                      type="button"
                      className="btn s g"
                      style={{ color: "#ff8da1" }}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (confirm("حذف المقطع؟")) {
                          await fetch("/api/music?id=" + t.id, { method: "DELETE" });
                          location.reload();
                        }
                      }}
                    >
                      🗑
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tracks.length > 0 && !filtered.length && (
        <div className="box" style={{ textAlign: "center" }}>
          <p className="hint" style={{ margin: 0 }}>لا توجد نتائج مطابقة للبحث.</p>
        </div>
      )}
    </div>
  );
}
