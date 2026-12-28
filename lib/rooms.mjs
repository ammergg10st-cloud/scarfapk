// Shared helpers for Watch Party Rooms (codes, privacy, polls, reactions, embeds, sounds)

export const ROOM_EMOJIS = ["❤️", "🔥", "😂", "😱", "👏", "😭", "💯", "👑"];

export const ROOM_SOUNDS = [
  { key: "sfx:clap", icon: "👏", label: "تصفيق" },
  { key: "sfx:hype", icon: "🔥", label: "هايب" },
  { key: "sfx:drum", icon: "🥁", label: "بادوم تس" },
  { key: "sfx:shock", icon: "😱", label: "صدمة" },
  { key: "sfx:laugh", icon: "😂", label: "ضحكة" },
  { key: "sfx:horn", icon: "🎺", label: "احتفال" },
];

export const ROOM_SOUND_KEYS = new Set(ROOM_SOUNDS.map((s) => s.key));

export const ROOM_CTRL_EVENTS = new Set(["ctrl:countdown", "ctrl:ready"]);

export const ROOM_PRIVACY = [
  { key: "public", label: "🌍 عامة (للجميع)", desc: "أي عضو يقدر يشوف الغرفة ويدخلها" },
  { key: "link", label: "🔗 برابط / كود", desc: "أي شخص معاه الرابط أو الكود فقط" },
  { key: "invite", label: "🔒 مقفولة / بدعوة", desc: "الأعضاء المدعوون والموجودون حاليًا فقط" },
];

export const DEFAULT_ICE_SERVERS = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:global.stun.twilio.com:3478" },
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

export function isValidVoiceDataUrl(raw) {
  const s = String(raw || "");
  if (!s.startsWith("data:audio/")) return false;
  if (s.length > 260000) return false;
  return /^data:audio\/(webm|ogg|mp4|mpeg|aac|wav)(;codecs=[^;]+)?;base64,[A-Za-z0-9+/=]+$/i.test(s);
}

// Synthesized Web Audio soundboard (zero external MP3 files needed)
export function playRoomSound(key, volume = 0.55) {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  let ctx;
  try {
    ctx = window.__scarfAudioCtx || new AC();
    window.__scarfAudioCtx = ctx;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {
    return;
  }
  const now = ctx.currentTime;
  const gainScale = Math.max(0.05, Math.min(1, Number(volume) || 0.55));

  const beep = (freq, start, dur, type = "sine", vol = 0.25, endFreq = null) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now + start);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
    g.gain.setValueAtTime(0.001, now + start);
    g.gain.linearRampToValueAtTime(vol * gainScale, now + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now + start);
    o.stop(now + start + dur + 0.02);
  };

  const noise = (start, dur, filterFreq = 1200, vol = 0.2) => {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.setValueAtTime(filterFreq, now + start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * gainScale, now + start);
    g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(now + start);
  };

  if (key === "sfx:clap") {
    for (let i = 0; i < 6; i++) noise(i * 0.11 + Math.random() * 0.03, 0.08, 1500 + Math.random() * 700, 0.22);
  } else if (key === "sfx:hype") {
    beep(392, 0, 0.12, "sawtooth", 0.18, 523);
    beep(523, 0.1, 0.12, "sawtooth", 0.18, 659);
    beep(784, 0.2, 0.3, "triangle", 0.26, 1046);
  } else if (key === "sfx:drum") {
    beep(150, 0, 0.14, "sine", 0.4, 55);
    beep(125, 0.16, 0.14, "sine", 0.38, 45);
    noise(0.32, 0.48, 3600, 0.2);
  } else if (key === "sfx:shock") {
    beep(240, 0, 0.45, "sawtooth", 0.2, 90);
    beep(340, 0.02, 0.42, "triangle", 0.16, 120);
  } else if (key === "sfx:laugh") {
    [0, 0.13, 0.26, 0.39].forEach((t, i) => beep(520 - i * 28, t, 0.09, "triangle", 0.22, 660 - i * 20));
  } else if (key === "sfx:horn") {
    beep(523, 0, 0.1, "sawtooth", 0.18);
    beep(659, 0.11, 0.1, "sawtooth", 0.18);
    beep(784, 0.22, 0.1, "sawtooth", 0.2);
    beep(1046, 0.33, 0.42, "sawtooth", 0.22);
  } else if (key === "tick") {
    beep(620, 0, 0.09, "sine", 0.25);
  } else if (key === "go") {
    beep(880, 0, 0.28, "triangle", 0.3, 1175);
  }
}
