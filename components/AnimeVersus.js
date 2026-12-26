"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { playCuteSound } from "@/lib/cute-sound";

function pickPair(list, avoidIds = []) {
  if (!Array.isArray(list) || list.length < 2) return [null, null];
  const pool = list.length >= 4 && avoidIds.length ? list.filter((x) => !avoidIds.includes(x.id)) : list;
  const src = pool.length >= 2 ? pool : list;
  const a = src[Math.floor(Math.random() * src.length)];
  const rest = list.filter((x) => x.id !== a.id);
  const b = rest[Math.floor(Math.random() * rest.length)];
  return [a, b];
}

export default function AnimeVersus({ items = [] }) {
  const [pair, setPair] = useState([null, null]);
  const [winnerId, setWinnerId] = useState("");
  const [wins, setWins] = useState({});
  const [battles, setBattles] = useState(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("scarf_versus_wins") || "{}");
      if (saved && typeof saved === "object") setWins(saved);
      const cnt = Number(localStorage.getItem("scarf_versus_count") || 0);
      if (cnt > 0) setBattles(cnt);
    } catch {}
    if (items.length >= 2) {
      setPair(pickPair(items));
    }
  }, [items]);

  if (items.length < 2) {
    return (
      <div className="box" style={{ textAlign: "center" }}>
        <p className="hint" style={{ margin: 0 }}>يلزم وجود أنميين على الأقل لبدء صراع الأنمي.</p>
      </div>
    );
  }

  const [left, right] = pair;
  const topChamp = Object.entries(wins)
    .sort((a, b) => b[1] - a[1])
    .map(([id, cnt]) => ({ item: items.find((x) => x.id === id), cnt }))
    .find((x) => x.item);

  function vote(chosen) {
    if (!chosen || winnerId) return;
    playCuteSound();
    setWinnerId(chosen.id);
    const nextWins = { ...wins, [chosen.id]: (wins[chosen.id] || 0) + 1 };
    const nextBattles = battles + 1;
    setWins(nextWins);
    setBattles(nextBattles);
    try {
      localStorage.setItem("scarf_versus_wins", JSON.stringify(nextWins));
      localStorage.setItem("scarf_versus_count", String(nextBattles));
    } catch {}
    setTimeout(() => {
      setWinnerId("");
      setPair(pickPair(items, [left?.id, right?.id]));
    }, 950);
  }

  const skip = () => {
    setWinnerId("");
    setPair(pickPair(items, [left?.id, right?.id]));
  };

  return (
    <div className="vs-wrap">
      <div className="row" style={{ margin: "0 0 12px", justifyContent: "space-between", flexWrap: "wrap" }}>
        <span className="chip" style={{ fontSize: 12 }}>⚔️ عدد المواجهات: {battles}</span>
        {topChamp && (
          <Link href={`/anime/${topChamp.item.id}`} className="tag gold" style={{ fontSize: 12 }}>
            👑 بطلك المفضل: {topChamp.item.title} ({topChamp.cnt} فوز)
          </Link>
        )}
      </div>

      <div className="vs-arena">
        {[left, right].map((a, idx) => {
          if (!a) return null;
          const isWin = winnerId === a.id;
          const isLose = winnerId && !isWin;
          return (
            <button
              key={a.id + ":" + idx}
              type="button"
              className={"vs-card" + (isWin ? " win" : "") + (isLose ? " lose" : "")}
              onClick={() => vote(a)}
              disabled={Boolean(winnerId)}
            >
              <div className="vs-poster">
                {a.cover ? <img src={a.cover} alt={a.title} /> : <span style={{ fontSize: 44 }}>🧣</span>}
                {isWin && <span className="vs-win-badge">👑 الفائز!</span>}
              </div>
              <div className="vs-meta">
                <b>{a.title}</b>
                <span className="hint" style={{ fontSize: 12 }}>
                  {a.category?.split(",")[0]} • {a.status}
                </span>
                {wins[a.id] > 0 && (
                  <span className="tag ok" style={{ fontSize: 10.5, marginTop: 4 }}>
                    🏆 {wins[a.id]} فوز
                  </span>
                )}
              </div>
            </button>
          );
        })}

        <div className="vs-bolt" aria-hidden="true">VS</div>
      </div>

      <div className="row" style={{ justifyContent: "center", marginTop: 14, gap: 8 }}>
        <button type="button" className="btn c s" onClick={skip} disabled={Boolean(winnerId)}>
          🔄 مواجهة جديدة
        </button>
        {topChamp && (
          <Link href={`/anime/${topChamp.item.id}`} className="btn p s">
            ▶ شاهد بطلك ({topChamp.item.title})
          </Link>
        )}
      </div>
    </div>
  );
}
