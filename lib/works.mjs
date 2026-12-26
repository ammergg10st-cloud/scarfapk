export const WORK_CHUNK_BYTES = 1024 * 1024; // 1 MB raw (~1.33 MB base64)
export const MAX_WORK_FILE_BYTES = 40 * 1024 * 1024; // 40 MB max per work file
export const MAX_WORK_RANGE_BYTES = 2 * 1024 * 1024; // 2 MB slice per Range response

const EXT_MIME = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  m4v: "video/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  srt: "text/plain; charset=utf-8",
  ass: "text/plain; charset=utf-8",
  vtt: "text/vtt; charset=utf-8",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  zip: "application/zip",
  rar: "application/vnd.rar",
  psd: "application/octet-stream",
};

export const ALLOWED_WORK_ACCEPT =
  "image/*,video/mp4,video/webm,video/quicktime,video/*,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac,audio/flac,audio/*,.pdf,.txt,.srt,.ass,.vtt,.doc,.docx,.zip,.rar";

export function inferWorkMime(mime = "", filename = "") {
  const m = String(mime || "").trim().toLowerCase();
  if (m && m !== "application/octet-stream") return m;
  const ext = String(filename || "").split(".").pop()?.toLowerCase() || "";
  return EXT_MIME[ext] || "application/octet-stream";
}

export function workMediaCategory(mime = "", filename = "") {
  const m = inferWorkMime(mime, filename);
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m.startsWith("image/")) return "image";
  if (m === "application/pdf") return "pdf";
  return "file";
}

export function isInlineSafeMime(mime = "") {
  const m = String(mime || "").toLowerCase();
  return (
    m.startsWith("video/") ||
    m.startsWith("audio/") ||
    m.startsWith("image/") ||
    m === "application/pdf" ||
    m.startsWith("text/plain") ||
    m.startsWith("text/vtt")
  );
}

export function formatBytes(bytes = 0) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export function workMediaBadge(work) {
  if (!work?.mediaUrl && !work?.hasChunks) return null;
  const cat = workMediaCategory(work.mediaMime, work.mediaName || work.mediaUrl);
  if (cat === "video") return { icon: "🎬", label: "فيديو" };
  if (cat === "audio") return { icon: "🎵", label: "صوت" };
  if (cat === "pdf") return { icon: "📄", label: "PDF" };
  if (cat === "image") return { icon: "🖼️", label: "صورة" };
  return { icon: "📎", label: "ملف" };
}
