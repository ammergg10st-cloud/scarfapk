"use client";

let sharedCtx = null;
let soundCursor = 0;

function getAudioCtx() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) sharedCtx = new Ctx();
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function softTone(ctx, freq, start, dur, type = "sine", vol = 0.13, endFreq = null) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

const CUTE_SOUNDS = [
  {
    name: "🌸 بوب كيوت",
    play(ctx, t) {
      softTone(ctx, 420, t, 0.11, "sine", 0.16, 980);
      softTone(ctx, 980, t + 0.07, 0.12, "triangle", 0.08, 1280);
    },
  },
  {
    name: "✨ بريق لطيف",
    play(ctx, t) {
      [783.99, 987.77, 1318.51, 1567.98].forEach((f, i) =>
        softTone(ctx, f, t + i * 0.055, 0.28, "sine", 0.1)
      );
    },
  },
  {
    name: "🐱 مياو صغير",
    play(ctx, t) {
      softTone(ctx, 560, t, 0.13, "triangle", 0.11, 920);
      softTone(ctx, 920, t + 0.11, 0.19, "sine", 0.1, 680);
    },
  },
  {
    name: "💖 جرس قلوب",
    play(ctx, t) {
      softTone(ctx, 880, t, 0.34, "sine", 0.11);
      softTone(ctx, 1108.73, t + 0.045, 0.34, "sine", 0.09);
      softTone(ctx, 1318.51, t + 0.09, 0.38, "triangle", 0.08);
    },
  },
  {
    name: "🍬 فقاعة حلوى",
    play(ctx, t) {
      softTone(ctx, 520, t, 0.09, "sine", 0.14, 1040);
      softTone(ctx, 680, t + 0.095, 0.1, "sine", 0.14, 1360);
    },
  },
  {
    name: "🎀 تشيبي بيب",
    play(ctx, t) {
      softTone(ctx, 1046.5, t, 0.075, "sine", 0.11, 1318.5);
      softTone(ctx, 1318.5, t + 0.095, 0.095, "sine", 0.11, 1567.98);
    },
  },
  {
    name: "🌟 نجمة ناعمة",
    play(ctx, t) {
      [1046.5, 1318.5, 1174.66, 1567.98].forEach((f, i) =>
        softTone(ctx, f, t + i * 0.06, 0.24, "triangle", 0.085)
      );
    },
  },
  {
    name: "🍓 نغمة فرح",
    play(ctx, t) {
      softTone(ctx, 659.25, t, 0.1, "sine", 0.12);
      softTone(ctx, 783.99, t + 0.08, 0.1, "sine", 0.12);
      softTone(ctx, 1046.5, t + 0.16, 0.26, "sine", 0.13);
    },
  },
];

export function playCuteSound() {
  try {
    const fx = CUTE_SOUNDS[soundCursor % CUTE_SOUNDS.length];
    soundCursor = (soundCursor + 1) % CUTE_SOUNDS.length;
    const ctx = getAudioCtx();
    if (ctx) fx.play(ctx, ctx.currentTime);
    return fx.name;
  } catch {
    return "";
  }
}

export function playBackSound() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Soft crisp "whoosh-pop" return chime
    softTone(ctx, 740, t, 0.08, "sine", 0.12, 520);
    softTone(ctx, 987.77, t + 0.045, 0.14, "triangle", 0.08, 659.25);
    softTone(ctx, 1318.5, t + 0.085, 0.11, "sine", 0.05, 880);
  } catch {}
}
