"use client";
import Link from "next/link";
import { useState } from "react";
import ReactionListButton from "./ReactionListButton";
export default function Social({ animeId, avg, count, mine, comments, me }) {
  const [t, setT] = useState("");
  const call = async (u, m, b) => { const r = await fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }); if (r.status === 401) return (location.href = "/login"); location.reload(); };
  return (<div className="box"><h3>التقييم والتعليقات</h3>
    <div className="row">{[1, 2, 3, 4, 5].map((n) => <button key={n} style={{ background: "none", border: 0, fontSize: 24, cursor: "pointer", color: n <= mine ? "#f8c33e" : "#777" }} onClick={() => call("/api/ratings", "POST", { animeId, value: n })}>★</button>)}<span className="hint">المتوسط {avg || "—"} ({count})</span><ReactionListButton type="rating" id={animeId} label={`من قيّموا (${count})`} /></div>
    {me ? <div className="row"><input style={{ flex: 1 }} maxLength={300} placeholder="اكتب تعليقك…" value={t} onChange={(e) => setT(e.target.value)} /><button className="btn p s" onClick={() => t.trim() && call("/api/comments", "POST", { animeId, text: t })}>نشر</button></div> : <p className="hint">سجّل الدخول لتعلّق وتقيّم.</p>}
    {comments.map((c) => <div key={c.id} className="row" style={{ borderBottom: "1px solid var(--line)" }}><Link href={`/u/${c.userId}`} style={{ fontWeight: 700, color: "var(--cyan)" }}>{c.name}{c.tier ? " 👑" : ""}</Link> <span style={{ flex: 1 }}>{c.text}</span>{me && (me.admin || me.id === c.userId) && <button className="btn s g" onClick={() => call("/api/comments?id=" + c.id, "DELETE")}>حذف</button>}</div>)}</div>);
}
