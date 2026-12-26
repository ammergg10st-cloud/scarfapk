"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { playCuteSound } from "@/lib/cute-sound";

const QUESTIONS = [
  {
    q: "ما هو اسم «ستاند» جوتارو كوجو في أنمي JoJo؟",
    anime: "JoJo's Bizarre Adventure",
    opts: ["The World", "Star Platinum", "Gold Experience", "Crazy Diamond"],
    ans: 1,
    info: "Star Platinum يتميز بسرعة خارقة وقوة مدمّرة وقدرة إيقاف الزمن!",
  },
  {
    q: "ما هو الاسم الكامل لـ «الأسلوب اللانهائي» الذي يستخدمه ساتورو غوجو؟",
    anime: "Jujutsu Kaisen",
    opts: ["Limitless (المحدود/اللانهائي)", "Malevolent Shrine", "Ten Shadows", "Blood Manipulation"],
    ans: 0,
    info: "قدرة Limitless مع الست أعين (Six Eyes) تجعل غوجو شبه مستحيل لمسه!",
  },
  {
    q: "من هو أول عضو انضم لطاقم قبعة القش بعد لوفي؟",
    anime: "One Piece",
    opts: ["نامي", "أوسوب", "رورونوا زورو", "سانجي"],
    ans: 2,
    info: "زورو هو اليد اليمنى للوفي وأول من انضم في رحلة البحث عن الون بيس.",
  },
  {
    q: "ما هي التقنية التي اخترعها ميناتو ناميكازي (الهوكاجي الرابع)؟",
    anime: "Naruto",
    opts: ["تشيدوري", "راسينغان", "أماراتيراس", "الظل الناسخ"],
    ans: 1,
    info: "راسينغان استغرقت من ميناتو 3 سنوات لإتقانها بدون أختام يد!",
  },
  {
    q: "ما اسم «الزانباكتو» الخاص بإيتشيغو كوروساكي؟",
    anime: "Bleach",
    opts: ["سينبونزاكورا", "زانغيتسو", "هيورينمارو", "بينيهيمي"],
    ans: 1,
    info: "زانغيتسو (القمر القاطع) هو سيف إيتشيغو الأيقوني!",
  },
  {
    q: "ما هي القدرة المميزة لتوجي فوشيجورو؟",
    anime: "Jujutsu Kaisen",
    opts: ["طاقة ملعونة لا نهائية", "القيد السماوي (جسد بلا طاقة ملعونة)", "استدعاء الأرواح", "النسخ الزمني"],
    ans: 1,
    info: "القيد السماوي منح توجي قوة بدنية وسرعة وحواس خارقة بدل الطاقة الملعونة.",
  },
  {
    q: "ما هو اسم «فيلق الاستكشاف» بالإنجليزية في Attack on Titan؟",
    anime: "Attack on Titan",
    opts: ["Garrison Regiment", "Military Police", "Survey Corps", "Titans Guard"],
    ans: 2,
    info: "فيلق الاستكشاف (أجنحة الحرية) هو من يخرج خارج الأسوار!",
  },
  {
    q: "ما اسم «ستاند» ديو براندو في الجزء الثالث؟",
    anime: "JoJo's Bizarre Adventure",
    opts: ["The World", "Killer Queen", "King Crimson", "Made in Heaven"],
    ans: 0,
    info: "The World — ZA WARUDO! يوقف الزمن لثوانٍ كاملة!",
  },
  {
    q: "من هو الشرير الذي يستخدم «توسيع المجال: الضريح الخبيث»؟",
    anime: "Jujutsu Kaisen",
    opts: ["ماهيتو", "ريومين سوكونا", "كينجاكو", "جوغو"],
    ans: 1,
    info: "Malevolent Shrine هو المجال الأسطوري لملك اللعنات سوكونا.",
  },
  {
    q: "ما نوع «نين» غون فريكس في Hunter x Hunter؟",
    anime: "Hunter x Hunter",
    opts: ["التعزيز (Enhancer)", "التحوّل (Transmuter)", "التحكّم (Manipulator)", "التجسيد (Conjurer)"],
    ans: 0,
    info: "اختبار الماء والورقة كشف أن غون معزّز (Enhancer)!",
  },
  {
    q: "ما اسم سيف رورونوا زورو الذي حصل عليه من مملكة وانو؟",
    anime: "One Piece",
    opts: ["شوسوي", "إنما (Enma)", "وادو إتشيمونجي", "سانداي كيتيتسو"],
    ans: 1,
    info: "إنما هو السيف الذي جرح به كوزوكي أودين الإمبراطور كايدو!",
  },
  {
    q: "من هو صاحب «الستاند» Killer Queen في JoJo؟",
    anime: "JoJo's Bizarre Adventure",
    opts: ["ديافولو", "يوشيكاغي كيرا", "إينريكو بوتشي", "فاني فالنتاين"],
    ans: 1,
    info: "كيرا يعيش بهدوء في موريو ويحول أي شيء يلمسه إلى قنبلة.",
  },
  {
    q: "ما هي أول «تنفس» يتعلّمها تانجيرو في Demon Slayer؟",
    anime: "Demon Slayer",
    opts: ["تنفس اللهب", "تنفس البرق", "تنفس الماء", "تنفس الرياح"],
    ans: 2,
    info: "درّبه أروكوداكي على تنفس الماء قبل أن يكتشف إتقانه لتنفس الشمس.",
  },
  {
    q: "ما اسم الكاتب الحقيقي وراء اسم «L» في عالم Death Note؟",
    anime: "Death Note",
    opts: ["لايت ياغامي", "إل لوليت (L Lawliet)", "ميهيل كيهل", "نيت ريفر"],
    ans: 1,
    info: "أعظم محقق في العالم — إل لوليت!",
  },
  {
    q: "من هو الشخص الذي يُلقّب بـ «الوميض الأصفر» في كونوها؟",
    anime: "Naruto",
    opts: ["كاكاشي هاتاكي", "جيرايا", "ميناتو ناميكازي", "توبيراما سينجو"],
    ans: 2,
    info: "سرعة ميناتو الخارقة مع الكوناي الموسوم أكسبته هذا اللقب المرعب.",
  },
  {
    q: "أي شخصية من JoJo تمتلك جملة «Yare Yare Daze»؟",
    anime: "JoJo's Bizarre Adventure",
    opts: ["جوزيف جوستار", "جوتارو كوجو", "جيورنو جيوفانا", "جوني جوستار"],
    ans: 1,
    info: "الجملة الأشهر لجوتارو كوجو!",
  },
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function rankForScore(score, maxScore) {
  const ratio = maxScore ? score / maxScore : 0;
  if (ratio >= 0.9) return { title: "👑 إمبراطور الأنمي", color: "#ffc83d" };
  if (ratio >= 0.7) return { title: "💎 أوتاكو أسطوري", color: "#00e5ff" };
  if (ratio >= 0.45) return { title: "⚡ جونين مخضرم", color: "#a855f7" };
  return { title: "🌱 جينين صاعد", color: "#4ade80" };
}

export default function AnimeQuiz() {
  const [round, setRound] = useState([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bestEver, setBestEver] = useState(0);

  const startNew = () => {
    setRound(shuffle(QUESTIONS).slice(0, 8));
    setIdx(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setDone(false);
    setCopied(false);
  };

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("scarf_quiz_best") || 0);
      if (saved > 0) setBestEver(saved);
    } catch {}
    startNew();
  }, []);

  if (!round.length) return null;

  const cur = round[idx];
  const maxScore = round.length * 100 + 300; // generous bonus ceiling for streaks
  const finalRank = rankForScore(score, round.length * 100);

  function choose(optIdx) {
    if (picked !== null) return;
    setPicked(optIdx);
    const correct = optIdx === cur.ans;
    if (correct) {
      playCuteSound();
      const bonus = streak >= 2 ? 40 : streak === 1 ? 20 : 0;
      const nextScore = score + 100 + bonus;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      if (nextScore > bestEver) {
        setBestEver(nextScore);
        try {
          localStorage.setItem("scarf_quiz_best", String(nextScore));
        } catch {}
      }
    } else {
      setStreak(0);
    }
  }

  function nextQuestion() {
    if (idx + 1 >= round.length) {
      setDone(true);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  }

  async function shareResult() {
    try {
      await navigator.clipboard.writeText(
        `🧠 جبت ${score} نقطة في تحدّي الأنمي على Scarf Studio! رتبتي: ${finalRank.title} (أعلى ستريك: ${bestStreak}) — تحدّاني: ${location.href}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (done) {
    return (
      <div className="box quiz-box" style={{ textAlign: "center" }}>
        <div className="quiz-trophy" aria-hidden="true">🏆</div>
        <h2 style={{ margin: "6px 0", color: finalRank.color }}>{finalRank.title}</h2>
        <div className="quiz-score-big">{score} <small>نقطة</small></div>
        <div className="row" style={{ justifyContent: "center", gap: 8, margin: "12px 0" }}>
          <span className="chip">🔥 أعلى ستريك: {bestStreak}</span>
          <span className="chip">🥇 رقمك القياسي: {bestEver}</span>
        </div>
        <div className="row" style={{ justifyContent: "center", gap: 8, marginTop: 16 }}>
          <button type="button" className="btn c" onClick={startNew}>🔄 جولة جديدة</button>
          <button type="button" className="btn p" onClick={shareResult}>
            {copied ? "✔ تم نسخ نتيجتك!" : "📋 شارك نتيجتك"}
          </button>
          <Link href="/leaderboard" className="btn g">🏆 المتصدرون</Link>
        </div>
      </div>
    );
  }

  const pct = Math.round(((idx + (picked !== null ? 1 : 0)) / round.length) * 100);

  return (
    <div className="box quiz-box">
      <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between" }}>
        <div className="row" style={{ margin: 0, gap: 6 }}>
          <span className="tag ok">سؤال {idx + 1} / {round.length}</span>
          <span className="tag gold">{cur.anime}</span>
        </div>
        <div className="row" style={{ margin: 0, gap: 6 }}>
          {streak >= 2 && <span className="tag" style={{ background: "#ff2e9333", color: "#ff7eb6" }}>🔥 x{streak}</span>}
          <span className="chip" style={{ fontSize: 12 }}>⭐ {score}</span>
        </div>
      </div>

      <div className="quiz-bar">
        <div style={{ width: `${pct}%` }} />
      </div>

      <h2 className="quiz-q">{cur.q}</h2>

      <div className="quiz-opts">
        {cur.opts.map((opt, i) => {
          const isCorrect = i === cur.ans;
          const isPicked = i === picked;
          let cls = "quiz-opt";
          if (picked !== null) {
            if (isCorrect) cls += " right";
            else if (isPicked) cls += " wrong";
            else cls += " dim";
          }
          return (
            <button key={opt} type="button" className={cls} disabled={picked !== null} onClick={() => choose(i)}>
              <span className="quiz-opt-idx">{["أ", "ب", "ج", "د"][i]}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="quiz-feedback">
          <p style={{ margin: 0, fontWeight: 700, color: picked === cur.ans ? "#4ade80" : "#ff9eb0" }}>
            {picked === cur.ans ? "✅ إجابة صحيحة!" : "❌ إجابة خاطئة!"}
          </p>
          <p className="hint" style={{ margin: "4px 0 10px" }}>{cur.info}</p>
          <button type="button" className="btn c" style={{ width: "100%" }} onClick={nextQuestion}>
            {idx + 1 >= round.length ? "🏁 عرض النتيجة النهائية" : "السؤال التالي ←"}
          </button>
        </div>
      )}
    </div>
  );
}
