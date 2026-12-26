"use client";
import Link from "next/link";

const MOODS = [
  { icon: "🔥", label: "حماسي وأكشن", cat: "أكشن", color: "#ff5e36" },
  { icon: "😂", label: "عايز أضحك", cat: "كوميديا", color: "#facc15" },
  { icon: "🕵️", label: "غموض وتشويق", cat: "غموض", color: "#a855f7" },
  { icon: "💔", label: "رومانسي ودراما", cat: "رومانسي", color: "#ff2e93" },
  { icon: "🧠", label: "ذكاء ونفسي", cat: "نفسي", color: "#38bdf8" },
  { icon: "🌌", label: "خيال وإيسيكاي", cat: "إيسيكاي", color: "#4ade80" },
];

export default function MoodPicker() {
  return (
    <div className="mood-wrap">
      <div className="mood-head">
        <b>🎭 مزاجك إيه النهاردة؟</b>
        <span className="hint" style={{ fontSize: 12 }}>اختار المود وهنوديك فورًا</span>
      </div>
      <div className="mood-row">
        {MOODS.map((m) => (
          <Link
            key={m.cat}
            href={`/?cat=${encodeURIComponent(m.cat)}`}
            className="mood-pill"
            style={{ "--mc": m.color }}
          >
            <span>{m.icon}</span>
            <span>{m.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className="mood-pill surprise"
          onClick={() => window.dispatchEvent(new CustomEvent("scarf-open-roulette"))}
        >
          <span>🎲</span>
          <span>فاجئني!</span>
        </button>
      </div>
    </div>
  );
}
