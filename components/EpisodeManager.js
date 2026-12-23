"use client";
import { useState, useRef, useEffect } from "react";
import * as tus from "tus-js-client";
import { validVideo } from "@/lib/pure.mjs";

const J = (u, m = "GET", b) =>
  fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => ({
    ok: r.ok,
    ...(await r.json().catch(() => ({}))),
  }));

const LBL = { pending: "في الانتظار", uploading: "جاري الرفع", processing: "جاري المعالجة", ready: "منشور", failed: "فشل" };
const COL = { ready: "#00e5ff", failed: "#ff5c7a", uploading: "#ffc83d", processing: "#ffc83d", pending: "#888" };
const dt = (t) => (t ? new Date(new Date(t) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "");

function uploadToR2(file, onP) {
  return new Promise(async (res, rej) => {
    const r = await J("/api/upload", "POST", { name: file.name, type: file.type || "video/mp4" });
    if (!r.ok || !r.uploadUrl) return rej(new Error(r.error || "تعذر تجهيز الرفع"));
    const x = new XMLHttpRequest();
    x.open("PUT", r.uploadUrl);
    x.setRequestHeader("Content-Type", file.type || "video/mp4");
    x.upload.onprogress = (e) => e.total && onP(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? res(r.publicUrl) : rej(new Error("فشل رفع الملف إلى التخزين السحابي (HTTP " + x.status + ")")));
    x.onerror = () => rej(new Error("تعذر الاتصال بـ Cloudflare R2 (راجع إعدادات CORS في الـ Bucket)"));
    x.send(file);
  });
}

export default function EpisodeManager({ anime, reload }) {
  const [mode, setMode] = useState("r2");
  const [f, setF] = useState({ animeId: "", season: 1, num: "", title: "", description: "", publishAt: "", videoUrl: "", hqUrl: "", thumbnailUrl: "" });
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [r2Pct, setR2Pct] = useState(0);
  const [up, setUp] = useState(null);
  const [edit, setEdit] = useState(null);
  const tusRef = useRef(null), poll = useRef(null), pick = useRef(null), pickFor = useRef(null);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const say = (t, err = false) => { setMsg(t); setIsErr(err); };

  useEffect(() => () => clearInterval(poll.current), []);
  useEffect(() => {
    const h = (e) => { if (up?.state === "uploading" || (r2Pct > 0 && r2Pct < 100)) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [up?.state, r2Pct]);

  function watchProcessing(id) {
    clearInterval(poll.current);
    let tries = 0;
    poll.current = setInterval(async () => {
      tries++;
      const r = await J("/api/stream/sync", "POST", { episodeId: id });
      if (r.uploadStatus === "ready") { clearInterval(poll.current); setUp({ id, pct: 100, state: "ready" }); say("✅ اكتملت معالجة الحلقة وأصبحت جاهزة!"); reload(); }
      else if (r.uploadStatus === "failed") { clearInterval(poll.current); setUp({ id, pct: 100, state: "failed", error: r.uploadError }); say(r.uploadError || "فشلت معالجة الفيديو", true); reload(); }
      else if (tries > 240) { clearInterval(poll.current); setUp({ id, pct: 100, state: "processing", error: "المعالجة تأخرت، حدّث القائمة لاحقًا" }); }
    }, 5000);
  }

  function run(id, fl, uploadUrl) {
    const u = new tus.Upload(fl, {
      uploadUrl,
      chunkSize: 50 * 1024 * 1024,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      metadata: { filename: fl.name, filetype: fl.type },
      onProgress: (a, b) => setUp({ id, pct: Math.floor((a / b) * 100), state: "uploading" }),
      onError: () => setUp((p) => ({ id, pct: p?.pct || 0, state: "interrupted", error: "انقطع الاتصال. اضغط استكمال لمتابعة الرفع." })),
      onSuccess: () => { setUp({ id, pct: 100, state: "processing" }); reload(); watchProcessing(id); },
    });
    tusRef.current = u;
    setUp({ id, pct: 0, state: "uploading" });
    u.start();
    reload();
  }

  async function begin(id, fl, route) {
    const bad = validVideo({ name: fl.name, type: fl.type, size: fl.size });
    if (bad) return say(bad, true);
    const r = await J(route, "POST", { episodeId: id, size: fl.size, name: fl.name, type: fl.type });
    if (!r.ok) {
      const errText = r.error || "تعذر بدء الرفع على Cloudflare Stream";
      setUp({ id, pct: 0, state: "failed", error: errText });
      say(errText, true);
      await J("/api/episodes/" + id, "PATCH", { uploadStatus: "failed", uploadError: errText });
      return reload();
    }
    run(id, fl, r.uploadUrl);
  }

  async function start() {
    setMsg("");
    if (!f.animeId) return say("اختر الأنمي أولًا (أضفه من أيقونة «➕ إضافة أنمي» لو لم يكن موجودًا)", true);
    if (!f.num || +f.num <= 0) return say("أدخل رقم الحلقة", true);

    if (mode === "r2") {
      if (!file) return say("اختر ملف الفيديو (MP4 أو WebM)", true);
      const bad = validVideo({ name: file.name, type: file.type, size: file.size });
      if (bad) return say(bad, true);
      setBusy(true);
      setR2Pct(1);
      try {
        const videoUrl = await uploadToR2(file, setR2Pct);
        const c = await J("/api/episodes", "POST", { ...f, videoUrl });
        if (!c.ok) throw new Error(c.error || "تعذر حفظ الحلقة");
        setF({ ...f, num: "", title: "", description: "", videoUrl: "", hqUrl: "", thumbnailUrl: "" });
        setFile(null);
        setR2Pct(0);
        say("✅ تم رفع الفيديو ونشر الحلقة وإرسال الإشعار للأعضاء!");
        reload();
      } catch (e) {
        setR2Pct(0);
        say(e.message || "تعذر رفع الفيديو", true);
      }
      setBusy(false);
      return;
    }

    if (mode === "url") {
      const url = f.videoUrl.trim();
      if (!url || !/^https?:\/\//i.test(url)) {
        return say("ضع رابط فيديو صحيحًا يبدأ بـ https://", true);
      }
      setBusy(true);
      const c = await J("/api/episodes", "POST", f);
      setBusy(false);
      if (!c.ok) return say(c.error || "تعذر نشر الحلقة", true);
      setF({ ...f, num: "", title: "", description: "", videoUrl: "", hqUrl: "", thumbnailUrl: "" });
      say("✅ تم نشر الحلقة بنجاح وإرسال الإشعار للأعضاء!");
      return reload();
    }

    if (!file) return say("اختر ملف الفيديو (MP4 أو WebM)", true);
    const bad = validVideo({ name: file.name, type: file.type, size: file.size });
    if (bad) return say(bad, true);
    setBusy(true);
    const c = await J("/api/episodes", "POST", { animeId: f.animeId, season: f.season, num: f.num, title: f.title, description: f.description, publishAt: f.publishAt });
    setBusy(false);
    if (!c.ok) return say(c.error || "تعذر إنشاء الحلقة", true);
    setF({ ...f, num: "", title: "", description: "" });
    const picked = file;
    setFile(null);
    await begin(c.id, picked, "/api/stream/init");
  }

  const pause = () => { tusRef.current?.abort(); setUp((p) => ({ ...p, state: "paused" })); };
  const resume = () => { setUp((p) => ({ ...p, state: "uploading", error: "" })); tusRef.current?.start(); };
  async function cancel() { tusRef.current?.abort(); const id = up.id; await J("/api/episodes/" + id, "PATCH", { uploadStatus: "failed", uploadError: "أُلغي الرفع" }); setUp(null); reload(); }
  async function saveEdit() { const r = await J("/api/episodes/" + edit.id, "PATCH", edit); if (!r.ok) return say(r.error || "تعذر الحفظ", true); setEdit(null); say("✅ تم حفظ تعديلات الحلقة"); reload(); }
  async function toggleHide(e) { const r = await J("/api/episodes/" + e.id, "PATCH", { hidden: !e.hidden }); if (!r.ok) return say(r.error || "تعذر التحديث", true); reload(); }
  async function del(e) { if (!confirm("حذف الحلقة والفيديو نهائيًا؟")) return; const r = await J("/api/episodes/" + e.id, "DELETE"); say(r.ok ? "تم حذف الحلقة" : r.error, !r.ok); reload(); }
  const needFile = (id, route) => { pickFor.current = { id, route }; pick.current.value = ""; pick.current.click(); };

  const eps = anime.flatMap((a) => (a.episodes || []).map((e) => ({ ...e, a }))).sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
  const active = (id) => up && up.id === id;

  return (
    <div className="box">
      <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
        <h3 style={{ margin: 0 }}>📤 رفع ونشر حلقة</h3>
        <div className="row" style={{ margin: 0 }}>
          <button type="button" className={"btn s " + (mode === "r2" ? "c" : "g")} onClick={() => { setMode("r2"); setMsg(""); }}>
            📤 رفع فيديو مباشر (R2 مجاني)
          </button>
          <button type="button" className={"btn s " + (mode === "stream" ? "p" : "g")} onClick={() => { setMode("stream"); setMsg(""); }}>
            ☁ Cloudflare Stream
          </button>
          <button type="button" className={"btn s " + (mode === "url" ? "c" : "g")} onClick={() => { setMode("url"); setMsg(""); }}>
            🔗 رابط فيديو
          </button>
        </div>
      </div>

      {!anime.length && (
        <div className="box" style={{ borderColor: "var(--org)" }}>
          ⚠️ لا يوجد أي أنمي مضاف بعد. اضغط تبويب <b>«➕ الأنمي»</b> لإضافة أنمي أولًا ثم ارجع لنشر حلقاته.
        </div>
      )}

      <div className="row">
        <select value={f.animeId} onChange={set("animeId")}>
          <option value="">اختر الأنمي</option>
          {anime.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
        </select>
        <input type="number" min="1" placeholder="الموسم" style={{ width: 90 }} value={f.season} onChange={set("season")} />
        <input type="number" min="1" placeholder="رقم الحلقة" style={{ width: 110 }} value={f.num} onChange={set("num")} />
        <input style={{ flex: 1, minWidth: 160 }} placeholder="عنوان الحلقة (اختياري)" value={f.title} onChange={set("title")} />
      </div>

      <textarea style={{ width: "100%", margin: "6px 0" }} rows={2} placeholder="وصف الحلقة (اختياري)" value={f.description} onChange={set("description")} />

      {mode === "r2" && (
        <>
          <p className="hint" style={{ margin: "4px 0" }}>
            يرفع الفيديو مباشرة من جهازك إلى <b>Cloudflare R2</b> (مجاني 10GB بدون حد حجم ملفات Vercel!). يحتاج إضافة <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY</code>, <code>R2_SECRET_KEY</code>, <code>R2_BUCKET</code>, <code>R2_PUBLIC_URL</code> في Vercel مرة واحدة.
          </p>
          <div className="row">
            <label className="hint">ملف الفيديو (MP4 / WebM) <input type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
            <label className="hint">موعد النشر <input type="datetime-local" value={f.publishAt} onChange={set("publishAt")} /></label>
            <button className="btn c" disabled={busy} onClick={start}>{busy ? `جاري الرفع ${r2Pct}%` : "🚀 رفع ونشر فورًا"}</button>
          </div>
          {r2Pct > 0 && r2Pct < 100 && (
            <div style={{ background: "#090924", borderRadius: 8, overflow: "hidden", height: 14, margin: "8px 0" }}>
              <div style={{ width: r2Pct + "%", height: "100%", background: "linear-gradient(90deg,var(--cyan),var(--pink))", transition: "width .25s" }} />
            </div>
          )}
        </>
      )}

      {mode === "stream" && (
        <>
          <p className="hint" style={{ margin: "4px 0" }}>
            رفع ملفات على Cloudflare Stream (HLS تلقائي + صورة مصغرة). يحتاج <code>CLOUDFLARE_ACCOUNT_ID</code> و <code>CLOUDFLARE_STREAM_API_TOKEN</code> في Vercel.
          </p>
          <div className="row">
            <label className="hint">ملف الفيديو (MP4 / WebM) <input type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
            <label className="hint">موعد النشر <input type="datetime-local" value={f.publishAt} onChange={set("publishAt")} /></label>
            <button className="btn p" disabled={busy || up?.state === "uploading"} onClick={start}>{busy ? "جارٍ البدء…" : "رفع ونشر"}</button>
          </div>
        </>
      )}

      {mode === "url" && (
        <>
          <input style={{ width: "100%", margin: "6px 0" }} placeholder="رابط الفيديو https://... (MP4 / WebM / M3U8 / Google Drive / YouTube / ok.ru)" value={f.videoUrl} onChange={set("videoUrl")} />
          <div className="row">
            <input style={{ flex: 1, minWidth: 180 }} placeholder="رابط جودة عالية 1080p (اختياري)" value={f.hqUrl} onChange={set("hqUrl")} />
            <input style={{ flex: 1, minWidth: 180 }} placeholder="رابط صورة مصغرة (اختياري)" value={f.thumbnailUrl} onChange={set("thumbnailUrl")} />
          </div>
          <div className="row">
            <label className="hint">موعد النشر <input type="datetime-local" value={f.publishAt} onChange={set("publishAt")} /></label>
            <button className="btn c" disabled={busy} onClick={start}>{busy ? "جارٍ النشر…" : "🚀 نشر بالرابط"}</button>
          </div>
        </>
      )}

      {msg && (
        <div className="box" style={{ borderColor: isErr ? "#ff5c7a" : "var(--cyan)", color: isErr ? "#ff9eb0" : "#9df5ff", margin: "10px 0" }}>
          {msg}
        </div>
      )}

      {up && ["uploading", "paused", "interrupted"].includes(up.state) && (
        <div className="box">
          <div style={{ background: "#090924", borderRadius: 8, overflow: "hidden", height: 14 }}>
            <div style={{ width: up.pct + "%", height: "100%", background: "var(--cyan)", transition: "width .3s" }} />
          </div>
          <div className="row">
            <b>{up.pct}%</b>
            <span className="hint">{up.state === "paused" ? "متوقف مؤقتًا" : up.state === "interrupted" ? up.error : "جاري الرفع… لا تغلق الصفحة"}</span>
            {up.state === "uploading" && <button className="btn s g" onClick={pause}>إيقاف مؤقت</button>}
            {["paused", "interrupted"].includes(up.state) && <button className="btn s p" onClick={resume}>استكمال</button>}
            <button className="btn s g" onClick={cancel}>إلغاء</button>
          </div>
        </div>
      )}
      {up?.state === "processing" && <p className="hint">اكتمل الرفع، جاري معالجة الفيديو في Cloudflare…</p>}

      <input ref={pick} type="file" accept="video/mp4,video/webm,.mp4,.webm" style={{ display: "none" }} onChange={(e) => { const fl = e.target.files[0]; if (fl && pickFor.current) begin(pickFor.current.id, fl, pickFor.current.route); }} />

      <h4>الحلقات المرفوعة ({eps.length})</h4>
      {eps.map((e) => (
        <div key={e.id} className="row" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
          {e.thumbnailUrl ? (
            <img src={e.thumbnailUrl} alt="" style={{ width: 80, height: 46, objectFit: "cover", borderRadius: 6 }} />
          ) : (
            <span style={{ width: 80, height: 46, borderRadius: 6, background: "#090924", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>🧣</span>
          )}
          <div style={{ flex: 1, minWidth: 180 }}>
            <b>{e.a.title}</b> — م{e.season} ح{e.num} {e.title && "• " + e.title}
            {e.hidden && <span className="tag bad" style={{ marginInlineStart: 6 }}>مخفية</span>}
            <br />
            <span className="hint">
              {new Date(e.publishAt) > new Date() ? "مجدولة • " : ""}
              {e.duration ? Math.round(e.duration / 60) + " دقيقة" : ""}
              {e.uploadError ? " • " + e.uploadError : ""}
            </span>
          </div>
          <span className="tag" style={{ borderColor: COL[e.uploadStatus] }}>{LBL[e.uploadStatus] || e.uploadStatus}</span>
          {e.uploadStatus === "uploading" && !active(e.id) && <button className="btn s p" onClick={() => needFile(e.id, "/api/stream/resume")}>استكمال الرفع</button>}
          {["failed", "pending"].includes(e.uploadStatus) && <button className="btn s p" onClick={() => needFile(e.id, "/api/stream/init")}>إعادة الرفع</button>}
          {e.uploadStatus === "processing" && !active(e.id) && <button className="btn s g" onClick={async () => { await J("/api/stream/sync", "POST", { episodeId: e.id }); reload(); }}>تحديث</button>}
          <button className="btn s g" onClick={() => toggleHide(e)}>{e.hidden ? "👁 إظهار" : "🙈 إخفاء"}</button>
          <button className="btn s g" onClick={() => setEdit({ id: e.id, season: e.season, num: e.num, title: e.title, description: e.description, videoUrl: e.videoUrl || "", hqUrl: e.hqUrl || "", publishAt: dt(e.publishAt) })}>✏ تعديل</button>
          <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del(e)}>🗑 حذف</button>
        </div>
      ))}
      {!eps.length && <p className="hint">لا توجد حلقات بعد.</p>}

      {edit && (
        <div className="box" style={{ borderColor: "var(--cyan)" }}>
          <h4>✏ تعديل الحلقة</h4>
          <div className="row">
            <input type="number" style={{ width: 90 }} value={edit.season} onChange={(e) => setEdit({ ...edit, season: e.target.value })} />
            <input type="number" style={{ width: 110 }} value={edit.num} onChange={(e) => setEdit({ ...edit, num: e.target.value })} />
            <input style={{ flex: 1 }} placeholder="العنوان" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
          </div>
          <input style={{ width: "100%", margin: "6px 0" }} placeholder="رابط الفيديو https://... (يُفعّل الحلقة فورًا)" value={edit.videoUrl} onChange={(e) => setEdit({ ...edit, videoUrl: e.target.value })} />
          <input style={{ width: "100%", margin: "6px 0" }} placeholder="رابط جودة عالية 1080p (اختياري)" value={edit.hqUrl} onChange={(e) => setEdit({ ...edit, hqUrl: e.target.value })} />
          <textarea style={{ width: "100%" }} rows={2} placeholder="الوصف" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
          <div className="row">
            <label className="hint">موعد النشر <input type="datetime-local" value={edit.publishAt} onChange={(e) => setEdit({ ...edit, publishAt: e.target.value })} /></label>
            <button className="btn c s" onClick={saveEdit}>حفظ</button>
            <button className="btn g s" onClick={() => setEdit(null)}>إلغاء</button>
          </div>
        </div>
      )}
    </div>
  );
}
