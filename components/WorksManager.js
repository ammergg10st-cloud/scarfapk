"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { compressImage } from "@/lib/image";
import { useConfirm } from "./ConfirmProvider";

const KINDS = ["تصميم", "رسم", "مونتاج", "دوبلاج", "كتابة", "ترجمة", "موسيقى", "أخرى"];
const J = (u, m = "GET", b) =>
  fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => ({
    ok: r.ok,
    ...(await r.json().catch(() => ({}))),
  }));

export default function WorksManager({ userId, initialWorks = [] }) {
  const { confirm: askConfirm } = useConfirm();
  const [works, setWorks] = useState(initialWorks);
  const [f, setF] = useState({ title: "", description: "", kind: "تصميم", image: "", link: "" });
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);

  const say = (t, err = false) => {
    setMsg(t);
    setIsErr(err);
  };

  async function reload() {
    const r = await fetch(`/api/works?userId=${encodeURIComponent(userId)}`, { cache: "no-store" });
    if (r.ok) {
      const data = await r.json().catch(() => []);
      if (Array.isArray(data)) setWorks(data);
    }
  }

  useEffect(() => {
    if (!initialWorks.length) reload();
  }, [userId]);

  async function pickImage(file, onDone) {
    if (!file) return;
    setImgBusy(true);
    say("جاري تجهيز الصورة…");
    try {
      const dataUrl = await compressImage(file, { maxW: 960, maxH: 720, maxBytes: 420000, crop: false });
      onDone(dataUrl);
      say("✅ تم تجهيز الصورة");
    } catch (e) {
      say(e.message || "تعذر قراءة الصورة", true);
    }
    setImgBusy(false);
  }

  async function addWork() {
    if (!f.title.trim()) return say("اكتب عنوان العمل أولًا", true);
    setBusy(true);
    const r = await J("/api/works", "POST", f);
    setBusy(false);
    if (!r.ok) return say(r.error || "تعذر نشر العمل", true);
    setF({ title: "", description: "", kind: "تصميم", image: "", link: "" });
    say("✅ تم نشر عملك! يظهر الآن في بروفايلك وصفحة الأعضاء والمبدعين.");
    reload();
  }

  async function saveEdit() {
    if (!edit?.title?.trim()) return say("اكتب عنوان العمل", true);
    const r = await J("/api/works", "PATCH", edit);
    if (!r.ok) return say(r.error || "تعذر الحفظ", true);
    setEdit(null);
    say("✅ تم تعديل العمل");
    reload();
  }

  async function toggleHide(w) {
    const r = await J("/api/works", "PATCH", { id: w.id, hidden: !w.hidden });
    if (!r.ok) return say(r.error || "تعذر التحديث", true);
    reload();
  }

  async function del(w) {
    const ok = await askConfirm({
      title: "حذف العمل",
      message: "هل أنت متأكد من حذف هذا العمل نهائيًا؟",
      detail: w.title,
      danger: true,
      confirmText: "حذف العمل",
    });
    if (!ok) return;
    const r = await J("/api/works?id=" + w.id, "DELETE");
    if (!r.ok) return say(r.error || "تعذر الحذف", true);
    say("🗑 تم حذف العمل");
    reload();
  }

  return (
    <div className="box" style={{ borderColor: "var(--pink)" }}>
      <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
        <div>
          <h3 style={{ margin: 0 }}>🎨 أعمالي وإبداعاتي ({works.length})</h3>
          <span className="hint">اعرض رسمك، مونتاجك، دوبلاجك، تصميمك أو كتاباتك لتظهر لكل الأعضاء.</span>
        </div>
        <Link href={`/u/${userId}`} className="btn g s">
          👁 عرض في بروفايلي
        </Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 8, marginTop: 10 }}>
        <input placeholder="عنوان العمل" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <input dir="ltr" style={{ textAlign: "left" }} placeholder="رابط خارجي (https://...)" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
      </div>

      <textarea
        style={{ width: "100%", margin: "8px 0" }}
        rows={2}
        maxLength={600}
        placeholder="وصف قصير عن العمل…"
        value={f.description}
        onChange={(e) => setF({ ...f, description: e.target.value })}
      />

      <div className="row">
        <label className="btn g s file-btn">
          {imgBusy ? "جاري التجهيز…" : "🖼 رفع صورة للعمل"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) await pickImage(file, (url) => setF((cur) => ({ ...cur, image: url })));
            }}
          />
        </label>
        <input
          dir="ltr"
          style={{ flex: 1, minWidth: 160, textAlign: "left" }}
          placeholder="أو رابط صورة (https://...)"
          value={f.image.startsWith("data:") ? "" : f.image}
          onChange={(e) => setF({ ...f, image: e.target.value })}
        />
        {f.image && (
          <button type="button" className="btn g s" onClick={() => setF({ ...f, image: "" })}>
            إزالة الصورة
          </button>
        )}
        <button type="button" className="btn c s" disabled={busy || imgBusy} onClick={addWork}>
          {busy ? "جاري النشر…" : "🚀 نشر العمل"}
        </button>
      </div>

      {f.image && (
        <div style={{ margin: "8px 0" }}>
          <img src={f.image} alt="معاينة" style={{ maxHeight: 150, maxWidth: "100%", borderRadius: 12, border: "1px solid var(--line)" }} />
        </div>
      )}

      {msg && (
        <p className="hint" style={{ margin: "8px 0", color: isErr ? "#ff9eb0" : "var(--cyan)" }}>
          {msg}
        </p>
      )}

      {works.length > 0 && (
        <div className="dl-grid" style={{ marginTop: 14 }}>
          {works.map((w) => (
            <div key={w.id} className="dl-card" style={{ padding: 0, overflow: "hidden" }}>
              {w.image && (
                <Link href={`/work/${w.id}`} style={{ display: "block" }}>
                  <img src={w.image} alt={w.title} style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }} />
                </Link>
              )}
              <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                <div className="row" style={{ margin: 0, justifyContent: "space-between" }}>
                  <span className="tag ok">{w.kind}</span>
                  {w.hidden && <span className="tag bad">مخفي</span>}
                </div>
                <Link href={`/work/${w.id}`}><b style={{ fontSize: 15 }}>{w.title}</b></Link>
                {w.description && <p className="hint" style={{ margin: 0, fontSize: 12 }}>{w.description}</p>}
                <div className="row" style={{ margin: "2px 0", gap: 6 }}>
                  <span className="chip" style={{ fontSize: 11 }}>❤️ {w.likeCount ?? w._count?.likes ?? 0}</span>
                  <span className="chip" style={{ fontSize: 11 }}>💬 {w.commentCount ?? w._count?.comments ?? 0}</span>
                  <Link href={`/work/${w.id}`} className="btn c s" style={{ fontSize: 11, padding: "2px 10px", marginInlineStart: "auto" }}>👁 فتح</Link>
                </div>
                {w.link && (
                  <a href={w.link} target="_blank" rel="noopener noreferrer" className="hint" style={{ color: "var(--cyan)", fontSize: 12 }}>
                    🔗 فتح الرابط الخارجي
                  </a>
                )}
                <div className="row" style={{ marginTop: "auto", gap: 6 }}>
                  <button type="button" className="btn g s" onClick={() => setEdit({ id: w.id, title: w.title, description: w.description, kind: w.kind, link: w.link || "" })}>✏ تعديل</button>
                  <button type="button" className="btn g s" onClick={() => toggleHide(w)}>{w.hidden ? "👁 إظهار" : "🙈 إخفاء"}</button>
                  <button type="button" className="btn g s" style={{ color: "#ff8da1" }} onClick={() => del(w)}>🗑 حذف</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {edit && (
        <div className="box" style={{ borderColor: "var(--cyan)", marginTop: 12 }}>
          <h4>✏ تعديل العمل</h4>
          <div className="row">
            <input style={{ flex: 1 }} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>
              {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>
          <textarea style={{ width: "100%", margin: "6px 0" }} rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
          <div className="row">
            <input style={{ flex: 1 }} placeholder="الرابط الخارجي" value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} />
            <button type="button" className="btn c s" onClick={saveEdit}>حفظ</button>
            <button type="button" className="btn g s" onClick={() => setEdit(null)}>إلغاء</button>
          </div>
        </div>
      )}
    </div>
  );
}
