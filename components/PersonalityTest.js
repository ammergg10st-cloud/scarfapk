"use client";
import { useState } from "react";
import Link from "next/link";
import { playCuteSound } from "@/lib/cute-sound";

const CHARS = {
  jotaro: {
    name: "جوتارو كوجو",
    anime: "JoJo's Bizarre Adventure",
    emoji: "⭐",
    color: "#a855f7",
    quote: "Yare Yare Daze…",
    desc: "هادئ من برّا بس جواك نار وقوة لا تُصدق. ما بتحبش الكلام الكتير ودايمًا بتتصرف صح في اللحظة الحاسمة!",
    traits: { "الهدوء": 95, "القوة": 96, "الذكاء": 88 },
  },
  gojo: {
    name: "ساتورو غوجو",
    anime: "Jujutsu Kaisen",
    emoji: "♾️",
    color: "#38bdf8",
    quote: "في كل الأرض والسماء، وحدي أنا المُبجّل!",
    desc: "واثق من نفسك لدرجة جنونية، روحك مرحة، بس لما الجد يحضر محدش بيقدر يقف قدّامك!",
    traits: { "الثقة": 100, "الذكاء": 94, "الكاريزما": 98 },
  },
  toji: {
    name: "توجي فوشيجورو",
    anime: "Jujutsu Kaisen",
    emoji: "⛓️",
    color: "#c084fc",
    quote: "القواعد مش معمولة عشاني.",
    desc: "ذئب وحيد، ذكي، عملي وخطير جدًا! بتعتمد على نفسك فقط ودايمًا عندك خطة بديلة محدش شايفها.",
    traits: { "التخطيط": 96, "الاستقلالية": 100, "الخطورة": 97 },
  },
  luffy: {
    name: "مونكي دي لوفي",
    anime: "One Piece",
    emoji: "👒",
    color: "#ff5e36",
    quote: "هبقى ملك القراصنة!",
    desc: "قلبك نقي، شجاع، وبتحب صحابك أكتر من حياتك! المستحيل مش موجود في قاموسك.",
    traits: { "الشجاعة": 100, "الوفاء": 100, "العفوية": 96 },
  },
  minato: {
    name: "ميناتو ناميكازي",
    anime: "Naruto",
    emoji: "⚡",
    color: "#facc15",
    quote: "هحمي القرية والناس اللي بحبهم بأي تمن.",
    desc: "عبقري، سريع البديهة، لطيف مع الكل، بس في المعركة بتتحوّل لوميض محدش يلحقه!",
    traits: { "السرعة": 100, "الذكاء": 98, "اللطف": 94 },
  },
  ichigo: {
    name: "إيتشيغو كوروساكي",
    anime: "Bleach",
    emoji: "🗡️",
    color: "#fb923c",
    quote: "لو لازم أقاتل عشان أحميهم... هقاتل!",
    desc: "مسؤول وقلبك كبير رغم شكلك العصبي! دايمًا بتقف جنب اللي محتاجك بدون تردد.",
    traits: { "الحماية": 99, "الإصرار": 96, "القوة": 95 },
  },
};

const QS = [
  {
    q: "لما تدخل مكان جديد أو شلّة صحاب جديدة:",
    opts: [
      { t: "براقب في هدوء ومبتكلمش غير لما يلزم", c: ["jotaro", "toji"] },
      { t: "بكسّر التلج بالهزار والضحك فورًا", c: ["gojo", "luffy"] },
      { t: "بساعد اللي محتاج وأعمل جو مريح", c: ["minato", "ichigo"] },
    ],
  },
  {
    q: "لو واجهت مشكلة صعبة جدًا:",
    opts: [
      { t: "بحللها ببرود وألاقي ثغرة محدش شافها", c: ["toji", "minato"] },
      { t: "بواجهها وش لوش بكل قوتي وعزيمتي", c: ["luffy", "ichigo"] },
      { t: "ببتسم وواثق إني هعدّيها مهما حصل", c: ["gojo", "jotaro"] },
    ],
  },
  {
    q: "أكتر حاجة تهمّك في الحياة:",
    opts: [
      { t: "حريتي وإني أكون سيد قراري", c: ["toji", "luffy"] },
      { t: "حماية صحابي وأهلي بأي ثمن", c: ["ichigo", "minato"] },
      { t: "القوة والتميّز إني أكون رقم 1", c: ["gojo", "jotaro"] },
    ],
  },
  {
    q: "أسلوبك في القتال (لو كنت في عالم أنمي):",
    opts: [
      { t: "هجوم مباشر سريع وقوة ساحقة", c: ["jotaro", "ichigo"] },
      { t: "خدع وتخطيط وسرعة تخطف الأنظار", c: ["minato", "toji"] },
      { t: "قوة غريبة وغير متوقعة تدوّخ الخصم", c: ["gojo", "luffy"] },
    ],
  },
  {
    q: "يوم إجازتك المثالي:",
    opts: [
      { t: "قاعد لوحدي مع موسيقى أو أنمي هادي", c: ["jotaro", "toji"] },
      { t: "أكل حلو ومغامرة جديدة مع الصحاب", c: ["luffy", "gojo"] },
      { t: "أنجز حجات مفيدة وأطوّر نفسي", c: ["minato", "ichigo"] },
    ],
  },
  {
    q: "الناس بتوصفك بإيه أكتر حاجة؟",
    opts: [
      { t: "كاريزما ودمك خفيف ومختلف", c: ["gojo", "luffy"] },
      { t: "غامض وعقلك تقيل ومحدش بيتوقعك", c: ["toji", "jotaro"] },
      { t: "جدع ويُعتمد عليك في أي وقت", c: ["minato", "ichigo"] },
    ],
  },
];

export default function PersonalityTest() {
  const [step, setStep] = useState(0);
  const [scores, setScores] = useState({});
  const [resultKey, setResultKey] = useState("");
  const [copied, setCopied] = useState(false);

  const pick = (chars) => {
    playCuteSound();
    const next = { ...scores };
    for (const k of chars) next[k] = (next[k] || 0) + 1;
    setScores(next);
    if (step + 1 >= QS.length) {
      const best = Object.entries(next).sort((a, b) => b[1] - a[1])[0]?.[0] || "jotaro";
      setResultKey(best);
    } else {
      setStep(step + 1);
    }
  };

  const restart = () => {
    setStep(0);
    setScores({});
    setResultKey("");
    setCopied(false);
  };

  if (resultKey) {
    const ch = CHARS[resultKey];
    return (
      <div className="box quiz-box" style={{ borderColor: ch.color, textAlign: "center" }}>
        <div style={{ fontSize: 64, lineHeight: 1, marginBottom: 8 }}>{ch.emoji}</div>
        <span className="tag" style={{ borderColor: ch.color, color: ch.color, fontSize: 12 }}>
          {ch.anime}
        </span>
        <h2 style={{ margin: "8px 0 4px", fontSize: 28, color: ch.color }}>شخصيتك: {ch.name}</h2>
        <p style={{ margin: "0 0 10px", fontStyle: "italic", color: "#fff", fontWeight: 700 }}>«{ch.quote}»</p>
        <p className="hint" style={{ maxWidth: 480, margin: "0 auto 16px", lineHeight: 1.7 }}>{ch.desc}</p>

        <div style={{ maxWidth: 380, margin: "0 auto 18px", display: "flex", flexDirection: "column", gap: 8, textAlign: "start" }}>
          {Object.entries(ch.traits).map(([lbl, val]) => (
            <div key={lbl}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 3 }}>
                <b>{lbl}</b>
                <span style={{ color: ch.color }}>{val}%</span>
              </div>
              <div className="quiz-bar" style={{ margin: 0 }}>
                <div style={{ width: `${val}%`, background: ch.color }} />
              </div>
            </div>
          ))}
        </div>

        <div className="row" style={{ justifyContent: "center", gap: 8 }}>
          <button
            type="button"
            className="btn p"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`🔮 شخصيتي في اختبار Scarf طلعت «${ch.name}» من ${ch.anime}! ${ch.emoji} جرّب الاختبار: ${location.href}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {}
            }}
          >
            {copied ? "✔ تم نسخ نتيجتك!" : "📋 شارك شخصيتك"}
          </button>
          <button type="button" className="btn c" onClick={restart}>🔄 أعد الاختبار</button>
          <Link href="/" className="btn g">🏠 الرئيسية</Link>
        </div>
      </div>
    );
  }

  const cur = QS[step];
  return (
    <div className="box quiz-box">
      <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between" }}>
        <span className="tag ok">سؤال {step + 1} / {QS.length}</span>
        <span className="hint" style={{ fontSize: 12 }}>اختبار سريع وممتع</span>
      </div>
      <div className="quiz-bar">
        <div style={{ width: `${Math.round((step / QS.length) * 100)}%` }} />
      </div>
      <h2 className="quiz-q">{cur.q}</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {cur.opts.map((o, i) => (
          <button key={o.t} type="button" className="quiz-opt" onClick={() => pick(o.c)}>
            <span className="quiz-opt-idx">{["أ", "ب", "ج"][i]}</span>
            <span>{o.t}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
