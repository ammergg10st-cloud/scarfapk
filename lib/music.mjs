// Pure helpers for music/audio URLs, streaming, albums, and formatting

export const MAX_CHUNKED_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB without R2
export const AUDIO_CHUNK_BYTES = 1024 * 1024; // 1 MB raw (~1.33 MB base64) per chunk
export const MAX_STREAM_RANGE_BYTES = 2 * 1024 * 1024; // 2 MB per HTTP 206 slice (safe under Vercel 4.5 MB limit)

export function formatTime(sec) {
  const s = Number(sec);
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function normalizeAudioUrl(raw) {
  const s = String(raw || "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
  if (!s) return "";
  if (s.startsWith("/api/music/stream/")) return s;
  if (/^data:(audio|video)\/[\w.+-]+;base64,/i.test(s)) return s;
  if (/^(javascript|vbscript):/i.test(s)) return "";
  if (!/^https?:\/\//i.test(s)) return "";

  // Convert common Google Drive share links into direct download stream links
  const gdriveFile = s.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i);
  if (gdriveFile) return `https://drive.google.com/uc?export=download&id=${gdriveFile[1]}`;
  const gdriveOpen = s.match(/drive\.google\.com\/open\?id=([^&#]+)/i);
  if (gdriveOpen) return `https://drive.google.com/uc?export=download&id=${gdriveOpen[1]}`;

  // Convert Dropbox share links into direct media links
  if (/^https?:\/\/(www\.)?dropbox\.com\//i.test(s)) {
    try {
      const u = new URL(s);
      u.hostname = "dl.dropboxusercontent.com";
      u.searchParams.delete("dl");
      return u.toString();
    } catch {
      return s;
    }
  }
  return s;
}

export function extractYouTubeId(url) {
  const s = String(url || "").trim();
  const m =
    s.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,15})/i) ||
    null;
  return m ? m[1] : "";
}

export function getEmbedInfo(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return null;
  const yt = extractYouTubeId(s);
  if (yt) {
    return {
      kind: "youtube",
      src: `https://www.youtube.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1`,
      label: "YouTube",
    };
  }
  if (/^https?:\/\/(www\.)?soundcloud\.com\//i.test(s)) {
    return {
      kind: "soundcloud",
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(s)}&color=%2300e5ff&auto_play=true&hide_related=true&show_comments=false&visual=false`,
      label: "SoundCloud",
    };
  }
  return null;
}

export function isVideoTrack(track) {
  if (!track) return false;
  if (String(track.mimeType || "").toLowerCase().startsWith("video/")) return true;
  const u = String(track.url || "");
  if (/^data:video\//i.test(u)) return true;
  return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(u);
}

export function publicTrack(t) {
  if (!t) return null;
  const needsStream = Boolean(t.hasChunks) || String(t.url || "").startsWith("data:");
  return {
    id: t.id,
    title: t.title,
    artist: t.artist || "",
    album: t.album || "",
    albumId: t.albumId || null,
    cover: t.cover || "",
    lyrics: t.lyrics || "",
    hasLyrics: Boolean(String(t.lyrics || "").trim()),
    mimeType: t.mimeType || "",
    sizeBytes: t.sizeBytes || 0,
    hasChunks: Boolean(t.hasChunks),
    hidden: Boolean(t.hidden),
    createdAt: t.createdAt,
    url: needsStream ? `/api/music/stream/${t.id}` : t.url,
    isVideo: isVideoTrack(t),
  };
}

export function parseByteRange(header, total) {
  if (!header || !total || !/^bytes=/i.test(header)) return null;
  const raw = header.replace(/^bytes=/i, "").split(",")[0].trim();
  const [a, b] = raw.split("-");
  if (a === "" && b === "") return null;
  let start;
  let end;
  if (a === "") {
    const suffix = Number(b);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(a);
    end = b === "" ? total - 1 : Number(b);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start >= total) {
      return null;
    }
    end = Math.min(end, total - 1);
  }
  return { start, end };
}

export function inferAudioMime(mimeType, urlOrName = "") {
  const m = String(mimeType || "").trim().toLowerCase();
  if (/^(audio|video)\/[\w.+-]+$/.test(m)) return m;
  const s = String(urlOrName || "").toLowerCase();
  if (s.endsWith(".mp3")) return "audio/mpeg";
  if (s.endsWith(".wav")) return "audio/wav";
  if (s.endsWith(".ogg") || s.endsWith(".oga")) return "audio/ogg";
  if (s.endsWith(".m4a")) return "audio/mp4";
  if (s.endsWith(".aac")) return "audio/aac";
  if (s.endsWith(".flac")) return "audio/flac";
  if (s.endsWith(".webm")) return "video/webm";
  if (s.endsWith(".mov")) return "video/quicktime";
  if (s.endsWith(".mp4") || s.endsWith(".m4v")) return "video/mp4";
  return "audio/mpeg";
}

export function formatLrcStamp(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `[${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}.${String(cs).padStart(2, "0")}]`;
}

// Parses lyrics into lines supporting BOTH LRC timestamps ([mm:ss.xx] line)
// and plain text (auto-distributed across track duration).
export function parseLyricsLines(raw) {
  const text = String(raw || "").replace(/\r\n/g, "\n");
  if (!text.trim()) return { synced: false, lines: [] };

  const rawLines = text.split("\n");
  const timed = [];
  const plain = [];
  const stampRe = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const metaRe = /^\[(ti|ar|al|by|offset|re|ve|length):/i;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      plain.push("");
      continue;
    }
    if (metaRe.test(trimmed)) continue;

    const matches = [...trimmed.matchAll(stampRe)];
    if (matches.length) {
      const content = trimmed.replace(stampRe, "").trim();
      for (const m of matches) {
        const min = Number(m[1]);
        const sec = Number(m[2]);
        const fracRaw = m[3] || "0";
        const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
        const time = min * 60 + sec + frac;
        timed.push({ time, text: content });
      }
    } else {
      plain.push(trimmed);
    }
  }

  if (timed.length > 0) {
    timed.sort((a, b) => a.time - b.time);
    return {
      synced: true,
      lines: timed
        .filter((l) => l.text)
        .map((l, idx) => ({ idx, time: l.time, text: l.text })),
    };
  }

  return {
    synced: false,
    lines: plain.map((t, idx) => ({ idx, time: null, text: t })),
  };
}

export function activeLyricIndex(parsed, curTime = 0, duration = 0) {
  const lines = parsed?.lines || [];
  if (!lines.length) return -1;
  const t = Number(curTime) || 0;

  if (parsed.synced) {
    let active = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= t + 0.15) active = i;
      else break;
    }
    return active >= 0 ? active : 0;
  }

  // Plain text auto-sync: distribute non-empty lines smoothly across song duration
  const nonEmpty = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].text.trim()) nonEmpty.push(i);
  }
  if (!nonEmpty.length) return -1;
  const dur = Number(duration) || 0;
  if (dur <= 0 || t <= 0) return nonEmpty[0];
  const ratio = Math.max(0, Math.min(0.9999, t / dur));
  const pos = Math.floor(ratio * nonEmpty.length);
  return nonEmpty[pos];
}

export function lyricSeekTime(parsed, idx, duration = 0) {
  const lines = parsed?.lines || [];
  if (idx < 0 || idx >= lines.length) return 0;
  if (parsed.synced && Number.isFinite(lines[idx].time)) {
    return Math.max(0, lines[idx].time);
  }
  const nonEmpty = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].text.trim()) nonEmpty.push(i);
  }
  const pos = nonEmpty.indexOf(idx);
  const dur = Number(duration) || 0;
  if (pos < 0 || !nonEmpty.length || dur <= 0) return 0;
  return (pos / nonEmpty.length) * dur;
}
