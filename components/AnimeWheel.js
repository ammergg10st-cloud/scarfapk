"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { hasCategory } from "@/lib/categories.mjs";

const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "series", label: "مسلسلات" },
  { key: "movie", label: "أفلام" },
  { key: "أكشن", label: "أكشن" },
  { key: "رومانسي", label: "رومانسي" },
  { key: "كوميديا", label: "كوميديا" },
  { key: "فانتازيا", label: "فانتازيا" },
  { key: "غموض", label: "غموض" },
];

const SLICE_COLORS = [
  "#ff2e93",
  "#00b8d9",
  "#7b2cff",
  "#f59e0b",
  "#10b981",
  "#ef4444",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
  "#6366f1",
];

function playTick(pitch = 560) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!window.__scarfWheelAc) window.__scarfWheelAc = new AC();
    const ac = window.__scarfWheelAc;
    if (ac.state === "suspended") ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(pitch, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, ac.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.055);
  } catch {}
}

function playWin() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = window.__scarfWheelAc || new AC();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      const t = ac.currentTime + i * 0.09;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  } catch {}
}

function shortTitle(t = "") {
  const s = String(t || "").trim();
  return s.length > 15 ? s.slice(0, 14) + "…" : s;
}

export default function AnimeWheel({ animeList = [] }) {
  const [filter, setFilter] = useState("all");
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [muted, setMuted] = useState(false);
  const tickTimerRef = useRef(null);

  const slices = useMemo(() => {
    let pool = animeList;
    if (filter === "series" || filter === "movie") {
      pool = animeList.filter((a) => a.type === filter);
    } else if (filter !== "all") {
      pool = animeList.filter((a) => hasCategory(a.category, filter));
    }
    if (!pool.length) pool = animeList;
    const arr = [...pool];
    // Deterministic shuffle when shuffleSeed changes
    let s = (shuffleSeed + 1) * 9301 + 49297;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = Math.floor((s / 233280) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, 12);
  }, [animeList, filter, shuffleSeed]);

  const count = slices.length;
  const sliceDeg = count ? 360 / count : 360;

  function spin() {
    if (spinning || !count) return;
    setSpinning(true);
    setWinner(null);
    const chosenIdx = Math.floor(Math.random() * count);
    // Top pointer is at 0deg (-90deg SVG space); center of chosen slice should land at 0deg
    const targetSliceCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const extraSpins = 5 + Math.floor(Math.random() * 3);
    const nextAngle =
      angle - (angle % 360) + extraSpins * 360 + (360 - targetSliceCenter);
    setAngle(nextAngle);

    // Tick sounds slowing down
    clearInterval(tickTimerRef.current);
    let step = 0;
    const runTick = () => {
      step++;
      if (!muted) playTick(460 + (step % 4) * 55);
      if (step < 18) {
        tickTimerRef.current = setTimeout(runTick, 85 + step * 18);
      }
    };
    if (!muted) runTick();

    setTimeout(() => {
      clearTimeout(tickTimerRef.current);
      setSpinning(false);
      setWinner(slices[chosenIdx]);
      if (!muted) playWin();
    }, 4300);
  }

  // Build SVG slices
  const r = 155;
  const cx = 170;
  const cy = 170;

  return (
    <div style={{ maxWidth: 880, margin: "12px auto" }}>
      <div className="box" style={{ textAlign: "center" }}>
        <h1 style={{ margin: "0 0 6px" }}>🎡 عجلة حظ الأنمي</h1>
        <p className="hint" style={{ margin: "0 0 12px" }}>
          محتار تشوف إيه؟ لفّ العجلة وسيب القدر يختارلك الأنمي القادم من مكتبة Scarf!
        </p>

        <div className="row" style={{ justifyContent: "center", gap: 6, marginBottom: 14 }}>
          {FILTERS.map((fl) => (
            <button
              key={fl.key}
              type="button"
              className={"btn s " + (filter === fl.key ? "c" : "g")}
              disabled={spinning}
              onClick={() => {
                setFilter(fl.key);
                setWinner(null);
              }}
            >
              {fl.label}
            </button>
          ))}
        </div>

        {count < 2 ? (
          <p className="hint">أضف أنميات أكثر في الموقع لاستخدام العجلة.</p>
        ) : (
          <div className="wheel-layout">
            <div className="wheel-stage">
              <div className="wheel-pointer" aria-hidden="true">▼</div>
              <div
                className="wheel-disc"
                style={{
                  transform: `rotate(${angle}deg)`,
                  transition: spinning ? "transform 4.2s cubic-bezier(.12,.85,.14,1)" : "none",
                }}
              >
                <svg viewBox="0 0 340 340" width="100%" height="100%" aria-label="عجلة اختيار الأنمي">
                  {slices.map((item, i) => {
                    const startDeg = i * sliceDeg - 90;
                    const endDeg = startDeg + sliceDeg;
                    const startRad = (startDeg * Math.PI) / 180;
                    const endRad = (endDeg * Math.PI) / 180;
                    const x1 = cx + r * Math.cos(startRad);
                    const y1 = cy + r * Math.sin(startRad);
                    const x2 = cx + r * Math.cos(endRad);
                    const y2 = cy + r * Math.sin(endRad);
                    const large = sliceDeg > 180 ? 1 : 0;
                    const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
                    const midDeg = startDeg + sliceDeg / 2;
                    const tx = cx + r * 0.62 * Math.cos((midDeg * Math.PI) / 180);
                    const ty = cy + r * 0.62 * Math.sin((midDeg * Math.PI) / 180);
                    return (
                      <g key={item.id}>
                        <path d={d} fill={SLICE_COLORS[i % SLICE_COLORS.length]} stroke="#09081a" strokeWidth="2.5" />
                        <text
                          x={tx}
                          y={ty}
                          fill="#fff"
                          fontSize={count > 9 ? "10.5" : "12"}
                          fontWeight="800"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${midDeg}, ${tx}, ${ty})`}
                          style={{ textShadow: "0 1px 4px #000c" }}
                        >
                          {shortTitle(item.title)}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx={cx} cy={cy} r="28" fill="#09081a" stroke="#ffc83d" strokeWidth="4" />
                  <text x={cx} y={cy + 1} fill="#ffc83d" fontSize="18" textAnchor="middle" dominantBaseline="middle">🧣</text>
                </svg>
              </div>
            </div>

            <div className="wheel-side">
              <button
                type="button"
                className="btn p"
                style={{ width: "100%", padding: "13px 18px", fontSize: 16, fontWeight: 900 }}
                disabled={spinning}
                onClick={spin}
              >
                {spinning ? "🌀 جاري اللف…" : "🎯 لفّ العجلة الآن!"}
              </button>
              <div className="row" style={{ margin: "10px 0 0", gap: 6 }}>
                <button
                  type="button"
                  className="btn g s"
                  style={{ flex: 1 }}
                  disabled={spinning}
                  onClick={() => {
                    setShuffleSeed((s) => s + 1);
                    setWinner(null);
                  }}
                >
                  🔀 بدّل الأنميات
                </button>
                <button
                  type="button"
                  className="btn g s"
                  onClick={() => setMuted((m) => !m)}
                  title="تشغيل/كتم الصوت"
                >
                  {muted ? "🔇 مكتوم" : "🔊 الصوت"}
                </button>
              </div>

              {winner && (
                <div className="wheel-win-card">
                  <div className="wheel-win-badge">🎉 الاختيار الفائز!</div>
                  <div className="wheel-win-body">
                    <div className="wheel-win-cov">
                      {winner.cover ? <img src={winner.cover} alt={winner.title} /> : "🧣"}
                    </div>
                    <div style={{ minWidth: 0, flex: 1, textAlign: "start" }}>
                      <b style={{ fontSize: 17, display: "block" }}>{winner.title}</b>
                      <span className="hint" style={{ fontSize: 12 }}>
                        {winner.category} • {winner.type === "movie" ? "فيلم" : "مسلسل"}
                      </span>
                      <div className="row" style={{ margin: "10px 0 0", gap: 6 }}>
                        <Link href={`/anime/${winner.id}`} className="btn c s">▶ شاهد الآن</Link>
                        <button type="button" className="btn g s" onClick={spin}>↻ لفّ تاني</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!winner && !spinning && (
                <div className="box" style={{ marginTop: 12, padding: 12, textAlign: "start" }}>
                  <b style={{ fontSize: 13 }}>📋 الأنميات داخل العجلة ({count}):</b>
                  <div className="row" style={{ margin: "8px 0 0", gap: 5 }}>
                    {slices.map((s, i) => (
                      <span
                        key={s.id}
                        className="tag"
                        style={{
                          fontSize: 11,
                          borderColor: SLICE_COLORS[i % SLICE_COLORS.length],
                          background: `${SLICE_COLORS[i % SLICE_COLORS.length]}22`,
                        }}
                      >
                        {s.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
