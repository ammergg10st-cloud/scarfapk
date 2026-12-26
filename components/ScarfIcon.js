"use client";
import { useRef, useState } from "react";
import { playCuteSound } from "@/lib/cute-sound";

const SPARKS = ["🌸", "✨", "💖", "⭐", "🎀", "🍓"];

export default function ScarfIcon({ size = 40, interactive = true, sound = true, className = "" }) {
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

  function preventSelect(e) {
    e.preventDefault();
  }

  function onBurst() {
    if (!interactive) return;
    const id = Date.now();
    setBurst(id);
    if (sound) {
      const fxName = playCuteSound();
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
      className={`s-icon no-sel ${burst ? "pop" : ""} ${className}`}
      style={{ width: size, height: size }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onMouseDown={preventSelect}
      onDragStart={preventSelect}
      onContextMenu={preventSelect}
      onClick={onBurst}
    >
      <span className="s-ring" aria-hidden="true" />
      {burst > 0 && <span key={burst} className="s-wave" aria-hidden="true" />}
      <img
        src="/icons/icon-192.png"
        alt="Scarf"
        className="s-img no-sel"
        draggable={false}
        onMouseDown={preventSelect}
        onDragStart={preventSelect}
      />
      {soundLabel && (
        <span key={soundLabel.id} className="s-sound-tag no-sel" aria-hidden="true">
          {soundLabel.text}
        </span>
      )}
      {sparks.map((s) => (
        <span
          key={s.key}
          className="s-spark no-sel"
          style={{ "--dx": s.dx, "--dy": s.dy }}
          aria-hidden="true"
        >
          {s.char}
        </span>
      ))}
    </span>
  );
}
