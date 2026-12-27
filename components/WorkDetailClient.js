"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useConfirm } from "./ConfirmProvider";
import ReactionListButton from "./ReactionListButton";
import { formatBytes, workMediaCategory } from "@/lib/works.mjs";

export default function WorkDetailClient({ work, initialLiked, initialLikeCount, initialComments, me }) {
  const { confirm: askConfirm } = useConfirm();
  const [liked, setLiked] = useState(!!initialLiked);
  const [likeCount, setLikeCount] = useState(Number(initialLikeCount || 0));
  const [likeBusy, setLikeBusy] = useState(false);

  const [comments, setComments] = useState(initialComments || []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e) => { if (e.key === "Escape") setZoom(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  async function toggleLike() {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      const r = await fetch("/api/works/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: work.id }),
      });
      if (r.status === 401) {
        location.href = "/login";
        return;
      }
      const j = await r.json().catch(() => null);
      if (r.ok && j) {
        setLiked(!!j.liked);
        setLikeCount(Number(j.count ?? likeCount));
      }
    } catch {}
    setLikeBusy(false);
  }

  async function sendComment(e) {
    e?.preventDefault();
    setErr("");
    if (!text.trim()) return setErr("اكتب تعليقك أولًا");
    setBusy(true);
    try {
      const r = await fetch("/api/works/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: work.id, text }),
      });
      if (r.status === 401) {
        location.href = "/login";
        return;
      }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error || "تعذر إضافة التعليق");
      } else {
        setComments((cur) => [j, ...cur]);
        setText("");
      }
    } catch {
      setErr("تعذر الاتصال بالسيرفر");
    }
    setBusy(false);
  }

  async function delComment(id) {
    const ok = await askConfirm({
      title: "حذف التعليق",
      message: "هل تريد حذف هذا التعليق نهائيًا؟",
      danger: true,
      confirmText: "حذف التعليق",
    });
    if (!ok) return;
    const r = await fetch(`/api/works/comment?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (r.ok) setComments((cur) => cur.filter((c) => c.id !== id));
  }

  async function copyShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  const mediaCat = work.mediaUrl ? workMediaCategory(work.mediaMime, work.mediaName || work.mediaUrl) : null;
  const downloadHref = work.mediaUrl ? `${work.mediaUrl}${work.mediaUrl.includes("?") ? "&" : "?"}download=1` : "";

  return (
    <>
      {work.mediaUrl && mediaCat === "video" && (
        <div className="box" style={{ padding: 10 }}>
          <video
            controls
            playsInline
            preload="metadata"
            poster={work.image || undefined}
            src={work.mediaUrl}
            style={{ width: "100%", maxHeight: "72vh", borderRadius: 12, background: "#000" }}
          />
          <div className="row" style={{ marginTop: 8, marginBottom: 0, justifyContent: "space-between" }}>
            <span className="hint" style={{ fontSize: 12 }}>
              🎬 {work.mediaName || "فيديو"} {work.sizeBytes ? `• ${formatBytes(work.sizeBytes)}` : ""}
            </span>
            <a href={downloadHref} className="btn g s">⬇ تحميل الفيديو</a>
          </div>
        </div>
      )}

      {work.mediaUrl && mediaCat === "audio" && (
        <div className="box" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row" style={{ margin: 0, gap: 12, alignItems: "center" }}>
            {work.image ? (
              <img src={work.image} alt={work.title} style={{ width: 72, height: 72, borderRadius: 14, objectFit: "cover", border: "1px solid var(--line)" }} />
            ) : (
              <div style={{ width: 72, height: 72, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, background: "linear-gradient(135deg,var(--accent2),var(--pink))" }}>
                🎵
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block", fontSize: 15, wordBreak: "break-word" }}>{work.mediaName || work.title}</b>
              <span className="hint" style={{ fontSize: 12 }}>
                ملف صوتي {work.sizeBytes ? `• ${formatBytes(work.sizeBytes)}` : ""}
              </span>
            </div>
            <a href={downloadHref} className="btn g s">⬇ تحميل</a>
          </div>
          <audio controls preload="metadata" src={work.mediaUrl} style={{ width: "100%" }} />
        </div>
      )}

      {work.mediaUrl && mediaCat === "pdf" && (
        <div className="box" style={{ padding: 10 }}>
          <iframe
            src={work.mediaUrl}
            title={work.mediaName || work.title}
            style={{ width: "100%", height: "72vh", border: 0, borderRadius: 12, background: "#fff" }}
          />
          <div className="row" style={{ marginTop: 8, marginBottom: 0, justifyContent: "space-between" }}>
            <span className="hint" style={{ fontSize: 12 }}>
              📄 {work.mediaName || "PDF"} {work.sizeBytes ? `• ${formatBytes(work.sizeBytes)}` : ""}
            </span>
            <div className="row" style={{ margin: 0, gap: 6 }}>
              <a href={work.mediaUrl} target="_blank" rel="noopener noreferrer" className="btn c s">↗ فتح في تبويب</a>
              <a href={downloadHref} className="btn g s">⬇ تحميل PDF</a>
            </div>
          </div>
        </div>
      )}

      {work.mediaUrl && mediaCat === "file" && (
        <div className="box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div className="row" style={{ margin: 0, gap: 10 }}>
            <span style={{ fontSize: 30 }}>📎</span>
            <div>
              <b style={{ display: "block", wordBreak: "break-word" }}>{work.mediaName || "ملف مرفق"}</b>
              <span className="hint" style={{ fontSize: 12 }}>
                {work.sizeBytes ? formatBytes(work.sizeBytes) : "ملف جاهز للتحميل"}
              </span>
            </div>
          </div>
          <a href={downloadHref} className="btn c s">⬇ تحميل الملف</a>
        </div>
      )}

      {work.image && mediaCat !== "video" && mediaCat !== "audio" && (
        <div className="box" style={{ padding: 10, textAlign: "center" }}>
          <img
            src={work.image}
            alt={work.title}
            onClick={() => setZoom(true)}
            style={{
              maxWidth: "100%",
              maxHeight: "74vh",
              borderRadius: 12,
              cursor: "zoom-in",
              display: "block",
              margin: "0 auto",
            }}
          />
          <button type="button" className="btn g s" style={{ marginTop: 10 }} onClick={() => setZoom(true)}>
            🔍 فتح الصورة بالحجم الكامل
          </button>
        </div>
      )}

      {zoom && work.image && (
        <div className="modal-bg" onClick={() => setZoom(false)} style={{ padding: 12 }}>
          <button
            type="button"
            className="btn p s"
            onClick={() => setZoom(false)}
            style={{ position: "fixed", top: 14, insetInlineEnd: 14, zIndex: 100 }}
          >
            ✕ إغلاق
          </button>
          <img
            src={work.image}
            alt={work.title}
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "96vw", maxHeight: "90vh", borderRadius: 12, boxShadow: "0 20px 60px #000e" }}
          />
        </div>
      )}

      <div className="box">
        <div className="row" style={{ margin: 0, justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div className="row" style={{ margin: 0, gap: 8 }}>
            <button type="button" className={"btn " + (liked ? "p" : "g")} disabled={likeBusy} onClick={toggleLike}>
              {liked ? "❤️ أعجبني" : "🤍 إعجاب"} ({likeCount})
            </button>
            <ReactionListButton type="work" id={work.id} label={`من أعجبهم (${likeCount})`} />
            <a href="#comments" className="btn g">
              💬 التعليقات ({comments.length})
            </a>
            <button type="button" className="btn g s" onClick={copyShare}>
              {copied ? "✔ تم النسخ" : "🔗 مشاركة الرابط"}
            </button>
          </div>
          {work.link && (
            <a href={work.link} target="_blank" rel="noopener noreferrer" className="btn c s">
              ↗ فتح الرابط الخارجي
            </a>
          )}
        </div>
      </div>

      <div className="box" id="comments">
        <h3 style={{ margin: "0 0 10px" }}>💬 التعليقات ({comments.length})</h3>
        {me ? (
          <form onSubmit={sendComment} className="row" style={{ marginBottom: 14 }}>
            <input
              style={{ flex: 1, minWidth: 180 }}
              maxLength={400}
              placeholder="اكتب تعليقك أو رأيك في العمل…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn c s" disabled={busy}>
              {busy ? "جاري النشر…" : "نشر التعليق"}
            </button>
          </form>
        ) : (
          <p className="hint" style={{ marginTop: 0 }}>
            <Link href="/login" style={{ color: "var(--cyan)", fontWeight: 700 }}>سجّل الدخول</Link> للتفاعل والإعجاب وكتابة تعليق.
          </p>
        )}
        {err && <p style={{ color: "#ff9eb0", fontSize: 13, margin: "0 0 10px" }}>{err}</p>}

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {comments.map((c) => {
            const canDel = me && (me.canMod || me.id === c.userId || me.id === work.userId);
            return (
              <div key={c.id} className="m" style={{ maxWidth: "100%", width: "100%" }}>
                <div className="row" style={{ margin: 0, justifyContent: "space-between", gap: 8 }}>
                  <Link href={`/u/${c.user?.id || c.userId}`} className="row" style={{ margin: 0, gap: 8 }}>
                    <span className="av" style={{ width: 28, height: 28, fontSize: 12, marginInlineStart: 0 }}>
                      {c.user?.photo ? <img src={c.user.photo} alt="" /> : (c.user?.name || "S")[0].toUpperCase()}
                    </span>
                    <b style={{ color: "var(--cyan)", fontSize: 13 }}>
                      {c.user?.name || "عضو"} {c.user?.tier ? "👑" : ""}
                    </b>
                    <span className="hint" style={{ fontSize: 11 }}>
                      {new Date(c.createdAt).toLocaleDateString("ar-EG")}
                    </span>
                  </Link>
                  {canDel && (
                    <button type="button" className="btn g s" style={{ color: "#ff8da1", padding: "2px 8px", fontSize: 12 }} onClick={() => delComment(c.id)}>
                      حذف
                    </button>
                  )}
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 14, wordBreak: "break-word" }}>{c.text}</p>
              </div>
            );
          })}
          {!comments.length && <p className="hint" style={{ margin: 0 }}>لا توجد تعليقات بعد — كن أول من يعلّق!</p>}
        </div>
      </div>
    </>
  );
}
