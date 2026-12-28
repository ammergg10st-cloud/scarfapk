// Shared helpers for Watch Party Rooms (codes, privacy, polls, reactions, embeds)

export const ROOM_EMOJIS = ["❤️", "🔥", "😂", "😱", "👏", "😭", "💯", "👑"];

export const ROOM_PRIVACY = [
  { key: "public", label: "🌍 عامة (للجميع)", desc: "أي عضو يقدر يشوف الغرفة ويدخلها" },
  { key: "link", label: "🔗 برابط / كود", desc: "أي شخص معاه الرابط أو الكود فقط" },
  { key: "invite", label: "🔒 بدعوة فقط", desc: "الناس اللي بتختارهم وتبعتلهم دعوة فقط" },
];

export function generateRoomCode(len = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function safeRoomVideoUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("/api/episodes/stream/")) return s;
  if (/^https?:\/\//i.test(s)) {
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
  return "";
}

export function roomEmbedUrl(raw) {
  const s = String(raw || "").trim();
  const yt = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0&modestbranding=1&enablejsapi=1`;
  const gd = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([A-Za-z0-9_-]+)/);
  if (gd) return `https://drive.google.com/file/d/${gd[1]}/preview`;
  const ok = s.match(/ok\.ru\/video\/(\d+)/);
  if (ok) return `https://ok.ru/videoembed/${ok[1]}`;
  const dm = s.match(/dailymotion\.com\/video\/([A-Za-z0-9]+)/);
  if (dm) return `https://www.dailymotion.com/embed/video/${dm[1]}`;
  const vm = s.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return "";
}

export function parsePoll(poll) {
  let options = [];
  let votes = {};
  try {
    const o = JSON.parse(poll.options || "[]");
    if (Array.isArray(o)) options = o.map((x) => String(x).slice(0, 60)).filter(Boolean).slice(0, 5);
  } catch {}
  try {
    const v = JSON.parse(poll.votes || "{}");
    if (v && typeof v === "object") votes = v;
  } catch {}
  const counts = options.map(() => 0);
  let total = 0;
  for (const idx of Object.values(votes)) {
    const n = Number(idx);
    if (Number.isInteger(n) && n >= 0 && n < options.length) {
      counts[n]++;
      total++;
    }
  }
  return {
    id: poll.id,
    userId: poll.userId,
    question: poll.question,
    options,
    counts,
    total,
    votes,
    createdAt: poll.createdAt,
  };
}

export function computeLiveTime(room) {
  const base = Number(room?.currentTime || 0);
  if (!room?.isPlaying || !room?.syncAt) return Math.max(0, base);
  const delta = Math.max(0, (Date.now() - new Date(room.syncAt).getTime()) / 1000);
  // Cap runaway drift if nobody touched the room for hours
  return Math.max(0, base + Math.min(delta, 14400));
}
