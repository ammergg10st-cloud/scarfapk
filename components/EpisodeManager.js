"use client";
import { useState, useRef, useEffect } from "react";
import * as tus from "tus-js-client";
import { validVideo } from "@/lib/pure.mjs";
const J = (u, m = "GET", b) => fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => ({ ok: r.ok, ...(await r.json().catch(() => ({}))) }));
const LBL = { pending: "في الانتظار", uploading: "جاري الرفع", processing: "جاري المعالجة", ready: "اكتمل", failed: "فشل" };
const COL = { ready: "#4caf50", failed: "#f44", uploading: "#f8a73e", processing: "#f8a73e", pending: "#888" };
const dt = (t) => (t ? new Date(new Date(t) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "");
export default function EpisodeManager({ anime, reload }) {
  const [f, setF] = useState({ animeId: "", season: 1, num: "", title: "", description: "", publishAt: "" });
  const [file, setFile] = useState(null), [msg, setMsg] = useState(""), [up, setUp] = useState(null), [edit, setEdit] = useState(null);
  const tusRef = useRef(null), poll = useRef(null), pick = useRef(null), pickFor = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => () => clearInterval(poll.current), []);
  useEffect(() => { // تحذير قبل إغلاق الصفحة أثناء الرفع
    const h = (e) => { if (up?.state === "uploading") { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h);
  }, [up?.state]);

  function watchProcessing(id) {
    clearInterval(poll.current);
    let tries = 0;
    poll.current = setInterval(async () => {
      tries++;
      const r = await J("/api/stream/sync", "POST", { episodeId: id });
      if (r.uploadStatus === "ready") { clearInterval(poll.current); setUp({ id, pct: 100, state: "ready" }); reload(); }
      else if (r.uploadStatus === "failed") { clearInterval(poll.current); setUp({ id, pct: 100, state: "failed", error: r.uploadError }); reload(); }
      else if (tries > 240) { clearInterval(poll.current); setUp({ id, pct: 100, state: "processing", error: "المعالجة تأخرت، حدّث القائمة لاحقًا" }); }
    }, 5000);
  }
  function run(id, fl, uploadUrl) {
    const u = new tus.Upload(fl, {
      uploadUrl, chunkSize: 50 * 1024 * 1024, retryDelays: [0, 3000, 5000, 10000, 20000], metadata: { filename: fl.name, filetype: fl.type },
      onProgress: (a, b) => setUp({ id, pct: Math.floor((a / b) * 100), state: "uploading" }),
      onError: (e) => setUp((p) => ({ id, pct: p?.pct || 0, state: "interrupted", error: "انقطع الاتصال. اضغط استكمال لمتابعة الرفع من حيث توقف." })),
      onSuccess: () => { setUp({ id, pct: 100, state: "processing" }); reload(); watchProcessing(id); },
    });
    tusRef.current = u; setUp({ id, pct: 0, state: "uploading" }); u.start(); reload();
  }
  async function begin(id, fl, route) {
    const bad = validVideo({ name: fl.name, type: fl.type, size: fl.size });
    if (bad) return setMsg(bad);
    const r = await J(route, "POST", { episodeId: id, size: fl.size, name: fl.name, type: fl.type });
    if (!r.ok) { setUp({ id, pct: 0, state: "failed", error: r.error || "تعذر بدء الرفع" }); return reload(); }
    run(id, fl, r.uploadUrl);
  }
  async function start() {
    setMsg("");
    if (!f.animeId || !f.num) return setMsg("اختر الأنمي وأدخل رقم الحلقة");
    if (!file) return setMsg("اختر ملف الفيديو (MP4 أو WebM)");
    const bad = validVideo({ name: file.name, type: file.type, size: file.size });
    if (bad) return setMsg(bad);
    const c = await J("/api/episodes", "POST", f);
    if (!c.ok) return setMsg(c.error || "تعذر إنشاء الحلقة");
    setF({ ...f, num: "", title: "", description: "" }); setFile(null);
    await begin(c.id, file, "/api/stream/init");
  }
  const pause = () => { tusRef.current?.abort(); setUp((p) => ({ ...p, state: "paused" })); };
  const resume = () => { setUp((p) => ({ ...p, state: "uploading", error: "" })); tusRef.current?.start(); };
  async function cancel() { tusRef.current?.abort(); const id = up.id; await J("/api/episodes/" + id, "PATCH", { uploadStatus: "failed", uploadError: "أُلغي الرفع" }); setUp(null); reload(); }
  async function saveEdit() { const r = await J("/api/episodes/" + edit.id, "PATCH", edit); if (!r.ok) return setMsg(r.error || "تعذر الحفظ"); setEdit(null); setMsg("تم الحفظ"); reload(); }
  async function del(e) { if (!confirm("حذف الحلقة والفيديو نهائيًا؟")) return; const r = await J("/api/episodes/" + e.id, "DELETE"); setMsg(r.ok ? "تم الحذف" : r.error); reload(); }
  const needFile = (id, route) => { pickFor.current = { id, route }; pick.current.value = ""; pick.current.click(); };
  const eps = anime.flatMap((a) => a.episodes.map((e) => ({ ...e, a }))).sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
  const active = (id) => up && up.id === id;
  return (<div className="box"><h3>رفع حلقة (Cloudflare Stream)</h3>
    <div className="row"><select value={f.animeId} onChange={set("animeId")}><option value="">اختر الأنمي</option>{anime.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>
      <input type="number" min="1" placeholder="الموسم" style={{ width: 90 }} value={f.season} onChange={set("season")} /><input type="number" min="1" placeholder="رقم الحلقة" style={{ width: 110 }} value={f.num} onChange={set("num")} /><input style={{ flex: 1, minWidth: 160 }} placeholder="عنوان الحلقة" value={f.title} onChange={set("title")} /></div>
    <textarea style={{ width: "100%" }} rows={2} placeholder="وصف الحلقة" value={f.description} onChange={set("description")} />
    <div className="row"><label className="hint">ملف الفيديو (MP4 / WebM) <input type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
      <label className="hint">موعد النشر <input type="datetime-local" value={f.publishAt} onChange={set("publishAt")} /></label><button className="btn p" disabled={up?.state === "uploading"} onClick={start}>رفع ونشر</button></div>
    {msg && <p className="hint">{msg}</p>}
    {up && ["uploading", "paused", "interrupted"].includes(up.state) && <div className="box"><div style={{ background: "#0d0412", borderRadius: 8, overflow: "hidden", height: 14 }}><div style={{ width: up.pct + "%", height: "100%", background: "var(--pink)", transition: "width .3s" }} /></div>
      <div className="row"><b>{up.pct}%</b><span className="hint">{up.state === "paused" ? "متوقف مؤقتًا" : up.state === "interrupted" ? up.error : "جاري الرفع… لا تغلق الصفحة"}</span>
        {up.state === "uploading" && <button className="btn s g" onClick={pause}>إيقاف مؤقت</button>}{["paused", "interrupted"].includes(up.state) && <button className="btn s p" onClick={resume}>استكمال</button>}<button className="btn s g" onClick={cancel}>إلغاء</button></div></div>}
    {up?.state === "processing" && <p className="hint">اكتمل الرفع، جاري معالجة الفيديو في Cloudflare (قد تستغرق دقائق)…</p>}
    <input ref={pick} type="file" accept="video/mp4,video/webm,.mp4,.webm" style={{ display: "none" }} onChange={(e) => { const fl = e.target.files[0]; if (fl && pickFor.current) begin(pickFor.current.id, fl, pickFor.current.route); }} />
    <h4>الحلقات ({eps.length})</h4>
    {eps.map((e) => (<div key={e.id} className="row" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
      {e.thumbnailUrl ? <img src={e.thumbnailUrl} alt="" style={{ width: 80, height: 46, objectFit: "cover", borderRadius: 6 }} /> : <span style={{ width: 80, height: 46, borderRadius: 6, background: "#0d0412", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>🧣</span>}
      <div style={{ flex: 1, minWidth: 180 }}><b>{e.a.title}</b> — م{e.season} ح{e.num} {e.title && "• " + e.title}<br /><span className="hint">{new Date(e.publishAt) > new Date() ? "مجدولة • " : ""}{e.duration ? Math.round(e.duration / 60) + " دقيقة" : ""}{e.uploadError ? " • " + e.uploadError : ""}</span></div>
      <span className="tag" style={{ borderColor: COL[e.uploadStatus] }}>{LBL[e.uploadStatus] || e.uploadStatus}</span>
      {e.uploadStatus === "uploading" && !active(e.id) && <button className="btn s p" onClick={() => needFile(e.id, "/api/stream/resume")}>استكمال الرفع</button>}
      {["failed", "pending"].includes(e.uploadStatus) && <button className="btn s p" onClick={() => needFile(e.id, "/api/stream/init")}>إعادة الرفع</button>}
      {e.uploadStatus === "processing" && !active(e.id) && <button className="btn s g" onClick={async () => { await J("/api/stream/sync", "POST", { episodeId: e.id }); reload(); }}>تحديث الحالة</button>}
      <button className="btn s g" onClick={() => setEdit({ id: e.id, season: e.season, num: e.num, title: e.title, description: e.description, publishAt: dt(e.publishAt) })}>تعديل</button>
      <button className="btn s g" onClick={() => del(e)}>حذف</button></div>))}
    {!eps.length && <p className="hint">لا توجد حلقات بعد.</p>}
    {edit && <div className="box" style={{ borderColor: "var(--pink)" }}><h4>تعديل الحلقة</h4><div className="row"><input type="number" style={{ width: 90 }} value={edit.season} onChange={(e) => setEdit({ ...edit, season: e.target.value })} /><input type="number" style={{ width: 110 }} value={edit.num} onChange={(e) => setEdit({ ...edit, num: e.target.value })} /><input style={{ flex: 1 }} placeholder="العنوان" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></div>
      <textarea style={{ width: "100%" }} rows={2} placeholder="الوصف" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
      <div className="row"><label className="hint">موعد النشر <input type="datetime-local" value={edit.publishAt} onChange={(e) => setEdit({ ...edit, publishAt: e.target.value })} /></label><button className="btn p s" onClick={saveEdit}>حفظ</button><button className="btn g s" onClick={() => setEdit(null)}>إلغاء</button></div></div>}
  </div>);
}
