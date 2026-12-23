"use client";
import { useRef, useState } from "react";

const SPARKS = ["✨", "⚡", "★", "◆", "💖"];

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

function tone(ctx, freq, start, dur, type = "sine", vol = 0.14, endFreq = null) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

const SOUND_EFFECTS = [
  {
    name: "✨ Sparkle",
    play(ctx, t) {
      [587.33, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(ctx, f, t + i * 0.055, 0.22, "triangle", 0.12));
    },
  },
  {
    name: "⚡ Cyber Zap",
    play(ctx, t) {
      tone(ctx, 1180, t, 0.13, "sawtooth", 0.08, 280);
      tone(ctx, 560, t + 0.05, 0.12, "square", 0.05, 960);
    },
  },
  {
    name: "🎮 Level Up",
    play(ctx, t) {
      tone(ctx, 987.77, t, 0.09, "square", 0.06);
      tone(ctx, 1318.51, t + 0.085, 0.28, "square", 0.06);
    },
  },
  {
    name: "🌸 Pop",
    play(ctx, t) {
      tone(ctx, 320, t, 0.11, "sine", 0.18, 860);
      tone(ctx, 740, t + 0.08, 0.09, "triangle", 0.1, 420);
    },
  },
  {
    name: "🗡 Shing!",
    play(ctx, t) {
      tone(ctx, 1480, t, 0.18, "triangle", 0.1, 2400);
      tone(ctx, 2200, t + 0.03, 0.22, "sine", 0.08, 1760);
    },
  },
  {
    name: "💖 Chime",
    play(ctx, t) {
      tone(ctx, 659.25, t, 0.26, "sine", 0.13);
      tone(ctx, 830.61, t + 0.04, 0.26, "sine", 0.11);
      tone(ctx, 987.77, t + 0.08, 0.3, "triangle", 0.09);
    },
  },
  {
    name: "🚀 Boost",
    play(ctx, t) {
      tone(ctx, 220, t, 0.24, "sawtooth", 0.06, 880);
      tone(ctx, 440, t + 0.06, 0.2, "triangle", 0.09, 1320);
    },
  },
  {
    name: "🌟 Fanfare",
    play(ctx, t) {
      tone(ctx, 523.25, t, 0.11, "triangle", 0.12);
      tone(ctx, 659.25, t + 0.1, 0.11, "triangle", 0.12);
      tone(ctx, 783.99, t + 0.2, 0.13, "triangle", 0.13);
      tone(ctx, 1046.5, t + 0.31, 0.32, "sine", 0.14);
    },
  },
];

function playNextSound() {
  try {
    const fx = SOUND_EFFECTS[soundCursor % SOUND_EFFECTS.length];
    soundCursor = (soundCursor + 1) % SOUND_EFFECTS.length;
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
        setTimeout(() => setSoundLabel((cur) => (cur?.id === id ? null : cur)), 920);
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
