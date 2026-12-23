"use client";
import { useRef, useState } from "react";

const SPARKS = ["🌸", "✨", "💖", "⭐", "🎀", "🍓"];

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

function playNextSound() {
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

export default function ScarfIcon({ size = 40, interactive = true, sound = false, className = "" }) {
  const wrapRef = useRef(null);
  const [burst, setBurst] = useState(0);
  const [sparks, setSparks] = useState([]);
  const [soundLabel, setSoundLabel] = useState(null);

  function onMove(e) {
    if (!interactive || !wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    wrapRef.current.style.setProperty("--rx", `${(-y * 20).toFixed(1)}deg`);
    wrapRef.current.style.setProperty("--ry", `${(x * 20).toFixed(1)}deg`);
    wrapRef.current.style.setProperty("--mx", `${(x * 4).toFixed(1)}px`);
    wrapRef.current.style.setProperty("--my", `${(y * 4).toFixed(1)}px`);
  }

  function onLeave() {
    if (!wrapRef.current) return;
    wrapRef.current.style.setProperty("--rx", "0deg");
    wrapRef.current.style.setProperty("--ry", "0deg");
    wrapRef.current.style.setProperty("--mx", "0px");
    wrapRef.current.style.setProperty("--my", "0px");
  }

  function onBurst() {
    if (!interactive) return;
    const id = Date.now();
    setBurst(id);
    if (sound) {
      const fxName = playNextSound();
      if (fxName) {
        setSoundLabel({ id, text: fxName });
        setTimeout(() => setSoundLabel((cur) => (cur?.id === id ? null : cur)), 950);
      }
    }
    const arr = Array.from({ length: 7 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.4;
      const dist = size * 0.75 + 22 + Math.random() * 14;
      return {
        key: `${id}-${i}`,
        dx: `${(Math.cos(ang) * dist).toFixed(1)}px`,
        dy: `${(Math.sin(ang) * dist).toFixed(1)}px`,
        char: SPARKS[i % SPARKS.length],
      };
    });
    setSparks(arr);
    setTimeout(() => setSparks((cur) => cur.filter((s) => !s.key.startsWith(String(id)))), 750);
  }

  return (
    <span
      ref={wrapRef}
      className={`s-icon ${burst ? "pop" : ""} ${className}`}
      style={{ width: size, height: size }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={onBurst}
    >
      <span className="s-ring" aria-hidden="true" />
      {burst > 0 && <span key={burst} className="s-wave" aria-hidden="true" />}
      <img src="/icons/icon-192.png" alt="Scarf" className="s-img" draggable={false} />
      {soundLabel && (
        <span key={soundLabel.id} className="s-sound-tag" aria-hidden="true">
          {soundLabel.text}
        </span>
      )}
      {sparks.map((s) => (
        <span
          key={s.key}
          className="s-spark"
          style={{ "--dx": s.dx, "--dy": s.dy }}
          aria-hidden="true"
        >
          {s.char}
        </span>
      ))}
    </span>
  );
}
