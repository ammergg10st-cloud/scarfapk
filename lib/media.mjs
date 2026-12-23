// Pure audio/video track source parser (supports MP3/data URLs, Video-with-audio, Drive, Dropbox, YouTube, SoundCloud)

export function isVideoMediaUrl(url) {
  const s = String(url || "").trim();
  if (!s) return false;
  if (/^data:video\//i.test(s)) return true;
  return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(s);
}

export function extractYouTubeId(url) {
  const s = String(url || "").trim();
  const m =
    s.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,15})/i) ||
    null;
  return m ? m[1] : "";
}

export function parseAudioSource(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return { kind: "none", src: "", label: "" };

  // Inline base64 uploads
  if (/^data:video\//i.test(s)) return { kind: "video", src: s, label: "فيديو بصوت" };
  if (/^data:audio\//i.test(s)) return { kind: "audio", src: s, label: "صوت MP3" };

  // YouTube
  const yt = extractYouTubeId(s);
  if (yt) {
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1`,
      label: "YouTube",
    };
  }

  // SoundCloud
  if (/^https?:\/\/(www\.)?soundcloud\.com\//i.test(s)) {
    return {
      kind: "iframe",
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(s)}&color=%2300e5ff&auto_play=true&hide_related=true&show_comments=false&visual=false`,
      label: "SoundCloud",
    };
  }

  // Google Drive share link -> direct media URL
  const gd = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([A-Za-z0-9_-]{10,})/i);
  if (gd) {
    return {
      kind: "audio",
      src: `https://drive.google.com/uc?export=download&id=${gd[1]}`,
      label: "Google Drive",
    };
  }

  // Dropbox -> raw direct stream
  if (/^https?:\/\/(www\.)?dropbox\.com\//i.test(s)) {
    const raw = s.replace(/([?&])dl=0\b/, "$1raw=1");
    const finalSrc = /[?&]raw=1\b/.test(raw) ? raw : raw + (raw.includes("?") ? "&raw=1" : "?raw=1");
    return {
      kind: isVideoMediaUrl(finalSrc) ? "video" : "audio",
      src: finalSrc,
      label: isVideoMediaUrl(finalSrc) ? "فيديو بصوت" : "Dropbox",
    };
  }

  // Direct video file
  if (isVideoMediaUrl(s)) {
    return { kind: "video", src: s, label: "فيديو بصوت" };
  }

  // Direct audio file / stream
  if (/^https?:\/\//i.test(s)) {
    return { kind: "audio", src: s, label: "MP3 / صوت" };
  }

  return { kind: "none", src: "", label: "" };
}

export function formatTime(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n < 0) return "0:00";
  const m = Math.floor(n / 60);
  const s = Math.floor(n % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
