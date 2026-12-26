"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { playCuteSound } from "@/lib/cute-sound";
import { STATIC_QUESTIONS } from "@/lib/quiz.mjs";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function rankForScore(score, questionCount) {
  const ratio = questionCount ? score / (questionCount * 100) : 0;
  if (ratio >= 0.9) return { title: "👑 إمبراطور الأنمي", color: "#ffc83d" };
  if (ratio >= 0.7) return { title: "💎 أوتاكو أسطوري", color: "#00e5ff" };
  if (ratio >= 0.45) return { title: "⚡ جونين مخضرم", color: "#a855f7" };
  return { title: "🌱 جينين صاعد", color: "#4ade80" };
}

const MODES = [
  { key: "8", label: "8 أسئلة", count: 8 },
  { key: "12", label: "12 سؤال", count: 12 },
  { key: "20", label: "20 سؤال", count: 20 },
  { key: "all", label: "🔥 الكل", count: 999 },
];

export default function AnimeQuiz() {
  const [pool, setPool] = useState(STATIC_QUESTIONS);
  const [dynamicCount, setDynamicCount] = useState(0);
  const [mode, setMode] = useState("8");
  const [round, setRound] = useState([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bestEver, setBestEver] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const [top, setTop] = useState([]);
  const [savedMsg, setSavedMsg] = useState("");
  const [myDbStats, setMyDbStats] = useState(null);

  const startNew = (srcPool = pool, targetMode = mode) => {
    const cfg = MODES.find((m) => m.key === targetMode) || MODES[0];
    const shuffled = shuffle(srcPool);
    const chosen = cfg.key === "all" ? shuffled : shuffled.slice(0, Math.min(cfg.count, shuffled.length));
    setRound(chosen);
    setIdx(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setDone(false);
    setCopied(false);
    setSavedMsg("");
  };

  const loadQuizMeta = async (startAfter = false) => {
    try {
      const r = await fetch("/api/quiz", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json().catch(() => null);
      if (!j) return;
      const dyn = Array.isArray(j.dynamicQuestions) ? j.dynamicQuestions : [];
      const merged = [...STATIC_QUESTIONS, ...dyn];
      setPool(merged);
      setDynamicCount(dyn.length);
      setSignedIn(Boolean(j.signedIn));
      if (Array.isArray(j.top)) setTop(j.top);
      if (j.myScore) {
        setMyDbStats(j.myScore);
        setBestEver((prev) => Math.max(prev, Number(j.myScore.bestScore || 0)));
      }
      if (startAfter) {
        startNew(merged, "8");
      }
    } catch {
      if (startAfter) startNew(STATIC_QUESTIONS, "8");
    }
  };

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("scarf_quiz_best") || 0);
      if (saved > 0) setBestEver(saved);
    } catch {}
    startNew(STATIC_QUESTIONS, "8");
    loadQuizMeta(false);
  }, []);

  async function saveScoreToDb(finalScore, totalQuestions, finalBestStreak) {
    if (!signedIn) {
      setSavedMsg("سجّل دخولك ليُحفظ رقمك وتظهر في قائمة 🏆 المتصدرين!");
      return;
    }
    try {
      const r = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score: finalScore,
          count: totalQuestions,
          bestStreak: finalBestStreak,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setMyDbStats(j.stats);
        setBestEver((prev) => Math.max(prev, j.stats.bestScore));
        setSavedMsg(
          j.isNewBest
            ? "🎉 رقم قياسي جديد! تم تحديث ترتيبك في قائمة المتصدرين!"
            : "✅ تم حفظ نتيجتك وإضافتها إلى مجموع نقاطك في المتصدرين!"
        );
        loadQuizMeta(false);
      }
    } catch {}
  }

  if (!round.length) return null;

  const cur = round[idx];
  const finalRank = rankForScore(score, round.length);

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
      saveScoreToDb(score, round.length, bestStreak);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  }

  async function shareResult() {
    try {
      await navigator.clipboard.writeText(
        `🧠 جبت ${score} نقطة في تحدّي الأنمي (${round.length} سؤال) على Scarf Studio! رتبتي: ${finalRank.title} (أعلى ستريك: ${bestStreak}) — تحدّاني: ${location.href}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <>
      {/* Bank Counter & Mode Selector */}
      <div className="box" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between", padding: "12px 14px" }}>
        <div className="row" style={{ margin: 0, gap: 6 }}>
          <span className="tag ok" style={{ fontSize: 11.5 }}>
            📚 {pool.length} سؤال متاح
          </span>
          {dynamicCount > 0 && (
            <span className="tag gold" style={{ fontSize: 11 }}>
              +{dynamicCount} متجدد من أنميات Scarf
            </span>
          )}
          {myDbStats && (
            <span className="chip" style={{ fontSize: 11 }}>
              🏆 مجموعك: {myDbStats.totalPts} • جولاتك: {myDbStats.rounds}
            </span>
          )}
        </div>
        <div className="row" style={{ margin: 0, gap: 5 }}>
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              className={"btn s " + (mode === m.key ? "p" : "g")}
              style={{ fontSize: 11.5, padding: "4px 10px" }}
              onClick={() => {
                setMode(m.key);
                startNew(pool, m.key);
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {done ? (
        <div className="box quiz-box" style={{ textAlign: "center" }}>
          <div className="quiz-trophy" aria-hidden="true">🏆</div>
          <h2 style={{ margin: "6px 0", color: finalRank.color }}>{finalRank.title}</h2>
          <div className="quiz-score-big">{score} <small>نقطة</small></div>
          <div className="row" style={{ justifyContent: "center", gap: 8, margin: "12px 0" }}>
            <span className="chip">🔥 أعلى ستريك: {bestStreak}</span>
            <span className="chip">🥇 رقمك القياسي: {bestEver}</span>
            <span className="chip">📋 عدد الأسئلة: {round.length}</span>
          </div>
          {savedMsg && (
            <p style={{ margin: "6px 0 12px", fontSize: 13, color: signedIn ? "#4ade80" : "var(--org)", fontWeight: 700 }}>
              {savedMsg}{" "}
              {!signedIn && (
                <Link href="/login" style={{ color: "var(--cyan)", textDecoration: "underline" }}>
                  سجّل الدخول الآن
                </Link>
              )}
            </p>
          )}
          <div className="row" style={{ justifyContent: "center", gap: 8, marginTop: 14 }}>
            <button type="button" className="btn c" onClick={() => startNew(pool, mode)}>🔄 جولة جديدة</button>
            <button type="button" className="btn p" onClick={shareResult}>
              {copied ? "✔ تم نسخ نتيجتك!" : "📋 شارك نتيجتك"}
            </button>
            <Link href="/leaderboard" className="btn g">🏆 المتصدرون</Link>
          </div>
        </div>
      ) : (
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
            <div style={{ width: `${Math.round(((idx + (picked !== null ? 1 : 0)) / round.length) * 100)}%` }} />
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
                <button key={opt + ":" + i} type="button" className={cls} disabled={picked !== null} onClick={() => choose(i)}>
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
                {idx + 1 >= round.length ? "🏁 عرض النتيجة وحفظها" : "السؤال التالي ←"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mini Live Quiz Leaderboard */}
      <div className="box">
        <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>🧠 أبطال تحدّي الأنمي (Top 5)</h3>
          <Link href="/leaderboard" className="btn g s">كل المتصدرين ←</Link>
        </div>
        {top.length ? (
          <div className="lb-list">
            {top.map((r, i) => (
              <Link key={r.userId} href={`/u/${r.userId}`} className="lb-row">
                <span className="lb-rank">{["🥇", "🥈", "🥉"][i] || `#${i + 1}`}</span>
                <span className="av" style={{ width: 34, height: 34, fontSize: 13, marginInlineStart: 0 }}>
                  {r.photo ? <img src={r.photo} alt="" /> : (r.name || "S")[0].toUpperCase()}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{r.name}</b>
                  <div className="hint" style={{ fontSize: 11 }}>
                    مجموع: {r.totalPts} • جولات: {r.rounds} • ستريك: {r.bestStreak}
                  </div>
                </div>
                <span className="tag gold" style={{ fontSize: 11 }}>{r.bestScore}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="hint" style={{ margin: 0 }}>
            كن أول من ينهي جولة ويحجز المركز الأول في قائمة أبطال تحدّي الأنمي!
          </p>
        )}
      </div>
    </>
  );
}
