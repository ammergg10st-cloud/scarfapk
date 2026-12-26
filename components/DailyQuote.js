"use client";
import { useState } from "react";

const QUOTES = [
  { text: "لو لم تخاطر، لن تصنع أبدًا مستقبلك!", char: "مونكي دي لوفي", anime: "One Piece", color: "#ff5e36" },
  { text: "الذين يخالفون القوانين حثالة، لكن الذين يتخلّون عن أصدقائهم أسوأ من الحثالة.", char: "كاكاشي هاتاكي", anime: "Naruto", color: "#00e5ff" },
  { text: "أنا لا أهتم بأن أموت وأنا أحاول... طالما لم أتراجع!", char: "إيتشيغو كوروساكي", anime: "Bleach", color: "#fb923c" },
  { text: "توقّف عن الشكوى واصبح أقوى، فالحياة لا تنتظر الضعفاء.", char: "توجي فوشيجورو", anime: "Jujutsu Kaisen", color: "#a855f7" },
  { text: "الخطوة القادمة لك: ستقول إنك تعشق هذا الأنمي!", char: "جوزيف جوستار", anime: "JoJo's Bizarre Adventure", color: "#facc15" },
  { text: "أطول رحلة في العالم تبدأ بخطوة واحدة واثقة.", char: "تانجيرو كامادو", anime: "Demon Slayer", color: "#22c55e" },
  { text: "في كل الأرض والسماء، وحدي أنا المُبجّل.", char: "ساتورو غوجو", anime: "Jujutsu Kaisen", color: "#38bdf8" },
  { text: "إذا كنت تريد الفوز، قاتل! وإذا لم تقاتل، فلن تنتصر أبدًا.", char: "إيرين ييغر", anime: "Attack on Titan", color: "#ef4444" },
  { text: "أنا لا أعرف كيف أستسلم... هذا هو سري الوحيد.", char: "ناروتو أوزوماكي", anime: "Naruto", color: "#ffc83d" },
  { text: "استمتع بالالتفافات الصغيرة على الطريق، ففيها تجد ما يفوق ما بحثت عنه.", char: "جين فريكس", anime: "Hunter x Hunter", color: "#4ade80" },
  { text: "الشجاعة ليست غياب الخوف، بل التقدّم رغم وجوده.", char: "جوناثان جوستار", anime: "JoJo's Bizarre Adventure", color: "#818cf8" },
  { text: "كل ندم صغير يختفي عندما تصنع لحظة واحدة تستحق العيش.", char: "رورونوا زورو", anime: "One Piece", color: "#10b981" },
];

function dailyIndex() {
  const d = new Date();
  const seed = d.getFullYear() * 1000 + d.getMonth() * 31 + d.getDate();
  return seed % QUOTES.length;
}

export default function DailyQuote() {
  const [idx, setIdx] = useState(dailyIndex);
  const [copied, setCopied] = useState(false);
  const [fade, setFade] = useState(false);

  const q = QUOTES[idx];

  const next = () => {
    setFade(true);
    setTimeout(() => {
      setIdx((cur) => (cur + 1 + Math.floor(Math.random() * 2)) % QUOTES.length);
      setFade(false);
    }, 180);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`«${q.text}» — ${q.char} (${q.anime})`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <div className="quote-card" style={{ borderColor: `${q.color}66` }}>
      <div className="quote-glow" style={{ background: q.color }} aria-hidden="true" />
      <div className="quote-top">
        <span className="tag" style={{ borderColor: q.color, color: q.color, fontSize: 11 }}>
          ✨ اقتباس الأنمي اليومي
        </span>
        <div className="row" style={{ margin: 0, gap: 6 }}>
          <button type="button" className="quote-btn" onClick={copy} title="نسخ الاقتباس">
            {copied ? "✔" : "📋"}
          </button>
          <button type="button" className="quote-btn" onClick={next} title="اقتباس آخر">
            🔄
          </button>
        </div>
      </div>
      <div className={"quote-body" + (fade ? " fading" : "")}>
        <p className="quote-text">«{q.text}»</p>
        <div className="quote-attr">
          <b style={{ color: q.color }}>— {q.char}</b>
          <span className="hint" style={{ fontSize: 12 }}>({q.anime})</span>
        </div>
      </div>
    </div>
  );
}
