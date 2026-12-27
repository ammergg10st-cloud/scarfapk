"use client";
import { useState } from "react";
import Link from "next/link";
import { useConfirm } from "./ConfirmProvider";
import ReactionListButton from "./ReactionListButton";
import { CATEGORIES } from "@/lib/categories.mjs";

const STATUS_META = {
  open: { label: "مفتوح للتصويت", cls: "" },
  planned: { label: "📅 مخطّط له", cls: "gold" },
  dubbing: { label: "🎙️ جاري الدبلجة", cls: "ok" },
  done: { label: "✅ تمت الإضافة", cls: "ok" },
  rejected: { label: "مرفوض", cls: "bad" },
};

export default function RequestsBoard({ initialItems = [], me = null, canManage = false }) {
  const { confirm: askConfirm } = useConfirm();
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState("all");
  const [f, setF] = useState({ title: "", genre: "أكشن", note: "" });
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [busy, setBusy] = useState(false);

  const say = (t, err = false) => {
    setMsg(t);
    setIsErr(err);
  };

  async function addRequest(e) {
    e?.preventDefault();
    if (!me) {
      location.href = "/login";
      return;
    }
    if (f.title.trim().length < 2) return say("اكتب اسم الأنمي أو الفيلم أولًا", true);
    setBusy(true);
    try {
      const r = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        say(j.error || "تعذر إرسال الطلب", true);
      } else {
        setItems((cur) => [j, ...cur].sort((a, b) => b.voteCount - a.voteCount));
        setF({ title: "", genre: f.genre, note: "" });
        say("✅ تم إضافة طلبك بنجاح! اطلب من أصدقائك التصويت له.");
      }
    } catch {
      say("تعذر الاتصال بالسيرفر", true);
    }
    setBusy(false);
  }

  async function toggleVote(item) {
    if (!me) {
      location.href = "/login";
      return;
    }
    try {
      const r = await fetch("/api/requests/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: item.id }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setItems((cur) =>
          cur
            .map((x) => (x.id === item.id ? { ...x, voted: j.voted, voteCount: j.voteCount } : x))
            .sort((a, b) => b.voteCount - a.voteCount)
        );
      }
    } catch {}
  }

  async function changeStatus(id, status) {
    const r = await fetch("/api/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (r.ok) {
      setItems((cur) => cur.map((x) => (x.id === id ? { ...x, status } : x)));
      say("✅ تم تحديث حالة الطلب");
    }
  }

  async function removeItem(item) {
    const ok = await askConfirm({
      title: "حذف الطلب",
      message: "هل أنت متأكد من حذف هذا الاقتراح؟",
      detail: item.title,
      danger: true,
      confirmText: "حذف الطلب",
    });
    if (!ok) return;
    const r = await fetch(`/api/requests?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    if (r.ok) {
      setItems((cur) => cur.filter((x) => x.id !== item.id));
      say("🗑 تم حذف الطلب");
    }
  }

  const visible = filter === "all" ? items : items.filter((x) => x.status === filter);

  return (
    <>
      <form className="box" onSubmit={addRequest} style={{ borderColor: "var(--cyan)" }}>
        <h3 style={{ margin: "0 0 8px" }}>➕ اقترح أنمي أو فيلم للدبلجة</h3>
        <div className="row" style={{ margin: "0 0 8px" }}>
          <input
            style={{ flex: 2, minWidth: 180 }}
            placeholder="اسم الأنمي أو الفيلم (مثال: Vinland Saga)"
            maxLength={120}
            value={f.title}
            onChange={(e) => setF({ ...f, title: e.target.value })}
          />
          <select value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value })}>
            {CATEGORIES.slice(0, 18).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <input
            style={{ flex: 1, minWidth: 180 }}
            placeholder="سبب الاقتراح أو ملاحظة (اختياري)…"
            maxLength={300}
            value={f.note}
            onChange={(e) => setF({ ...f, note: e.target.value })}
          />
          <button type="submit" className="btn p" disabled={busy}>
            {busy ? "جاري الإرسال…" : me ? "🗳️ إرسال والتصويت" : "سجّل واقترح"}
          </button>
        </div>
        {msg && (
          <p style={{ margin: "8px 0 0", fontSize: 13, color: isErr ? "#ff9eb0" : "var(--cyan)" }}>{msg}</p>
        )}
      </form>

      <div className="chips" style={{ marginBottom: 14 }}>
        {[
          ["all", `الكل (${items.length})`],
          ["open", "مفتوح"],
          ["planned", "مخطّط له"],
          ["dubbing", "جاري الدبلجة"],
          ["done", "تمت الإضافة"],
        ].map(([k, lbl]) => (
          <button key={k} type="button" className={"btn s " + (filter === k ? "c" : "g")} onClick={() => setFilter(k)}>
            {lbl}
          </button>
        ))}
      </div>

      <div className="req-list">
        {visible.map((item) => {
          const st = STATUS_META[item.status] || STATUS_META.open;
          const canDel = me && (canManage || me.id === item.userId);
          return (
            <div key={item.id} className={"req-card" + (item.voted ? " voted" : "")}>
              <button
                type="button"
                className={"req-vote" + (item.voted ? " on" : "")}
                onClick={() => toggleVote(item)}
                title={item.voted ? "إلغاء التصويت" : "صوّت لهذا الطلب"}
              >
                <span>▲</span>
                <b>{item.voteCount}</b>
              </button>

              <div className="req-body">
                <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap" }}>
                  <b style={{ fontSize: 16 }}>{item.title}</b>
                  <span className="tag" style={{ fontSize: 11 }}>{item.genre}</span>
                  <span className={"tag " + st.cls} style={{ fontSize: 11 }}>{st.label}</span>
                </div>
                {item.note && <p className="hint" style={{ margin: "4px 0 0", fontSize: 13 }}>{item.note}</p>}
                <div className="row" style={{ margin: "6px 0 0", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
                  <Link href={`/u/${item.user.id}`} className="hint" style={{ fontSize: 11.5 }}>
                    بواسطة <b style={{ color: "var(--cyan)" }}>{item.user.name}</b>
                    {item.user.tier > 0 ? " 👑" : ""} • {new Date(item.createdAt).toLocaleDateString("ar-EG")}
                  </Link>
                  <div className="row" style={{ margin: 0, gap: 6 }}>
                    <ReactionListButton type="request" id={item.id} compact title={`من صوّتوا (${item.voteCount})`} />
                    {canManage && (
                      <select
                        style={{ padding: "3px 8px", fontSize: 11.5 }}
                        value={item.status}
                        onChange={(e) => changeStatus(item.id, e.target.value)}
                      >
                        {Object.entries(STATUS_META).map(([k, v]) => (
                          <option key={k} value={k}>{v.label}</option>
                        ))}
                      </select>
                    )}
                    {canDel && (
                      <button type="button" className="btn g s" style={{ color: "#ff8da1", padding: "2px 8px", fontSize: 11 }} onClick={() => removeItem(item)}>
                        🗑
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {!visible.length && (
          <div className="box" style={{ textAlign: "center" }}>
            <p className="hint" style={{ margin: 0 }}>لا توجد طلبات في هذا القسم بعد — كن أول من يقترح أنمي للدبلجة!</p>
          </div>
        )}
      </div>
    </>
  );
}
