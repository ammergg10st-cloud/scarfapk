"use client";
import Link from "next/link";
import { useState } from "react";
import ReactionListButton from "./ReactionListButton";

export default function WorkActions({ workId, initialLikes = 0, initialLiked = false, initialComments = 0 }) {
  const [likes, setLikes] = useState(Number(initialLikes || 0));
  const [liked, setLiked] = useState(!!initialLiked);
  const [busy, setBusy] = useState(false);

  async function toggleLike() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/works/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId }),
      });
      if (r.status === 401) {
        location.href = "/login";
        return;
      }
      const j = await r.json().catch(() => null);
      if (r.ok && j) {
        setLiked(!!j.liked);
        setLikes(Number(j.count ?? likes));
      }
    } catch {}
    setBusy(false);
  }

  return (
    <div className="row" style={{ margin: "6px 0 0", gap: 6 }}>
      <button
        type="button"
        className={"btn s " + (liked ? "p" : "g")}
        disabled={busy}
        onClick={toggleLike}
        aria-label={liked ? "إلغاء الإعجاب" : "إعجاب"}
      >
        {liked ? "❤️" : "🤍"} {likes}
      </button>
      <ReactionListButton type="work" id={workId} compact title="شاهد من عمل لايك" />
      <Link href={`/work/${workId}#comments`} className="btn g s">
        💬 {initialComments}
      </Link>
      <Link href={`/work/${workId}`} className="btn c s" style={{ marginInlineStart: "auto" }}>
        👁 عرض
      </Link>
    </div>
  );
}
