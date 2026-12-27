"use client";
import { useState, useRef, useEffect } from "react";
import * as tus from "tus-js-client";
import { validVideo } from "@/lib/pure.mjs";
import { MAX_CHUNKED_VIDEO_BYTES, VIDEO_CHUNK_BYTES } from "@/lib/related.mjs";
import { useConfirm } from "./ConfirmProvider";

const J = (u, m = "GET", b) =>
  fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => ({
    ok: r.ok,
    ...(await r.json().catch(() => ({}))),
  }));

const LBL = { pending: "في الانتظار", uploading: "جاري الرفع", processing: "جاري المعالجة", ready: "منشور", failed: "فشل" };
const COL = { ready: "#00e5ff", failed: "#ff5c7a", uploading: "#ffc83d", processing: "#ffc83d", pending: "#888" };
const dt = (t) => (t ? new Date(new Date(t) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "");

const blobToBase64 = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const idx = s.indexOf(",");
      res(idx >= 0 ? s.slice(idx + 1) : s);
    };
    r.onerror = () => rej(new Error("تعذر قراءة ملف الفيديو"));
    r.readAsDataURL(blob);
  });

function captureVideoThumb(file) {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const vid = document.createElement("video");
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = "metadata";
      let done = false;
      const finish = (out) => {
        if (done) return;
        done = true;
        URL.revokeObjectURL(url);
        resolve(out);
      };
      const timer = setTimeout(() => finish(""), 4500);
      vid.onloadeddata = () => {
        try {
          vid.currentTime = Math.min(2, Math.max(0, (vid.duration || 0) * 0.1));
        } catch {
          clearTimeout(timer);
          finish("");
        }
      };
      vid.onseeked = () => {
        try {
          const w = 480;
          const h = vid.videoWidth && vid.videoHeight ? Math.round((vid.videoHeight / vid.videoWidth) * w) : 270;
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d").drawImage(vid, 0, 0, w, h);
          clearTimeout(timer);
          finish(c.toDataURL("image/jpeg", 0.72));
        } catch {
          clearTimeout(timer);
          finish("");
        }
      };
      vid.onerror = () => {
        clearTimeout(timer);
        finish("");
      };
      vid.src = url;
    } catch {
      resolve("");
    }
  });
}

function uploadToR2(file, onP) {
  return new Promise(async (res, rej) => {
    const r = await J("/api/upload", "POST", { name: file.name, type: file.type || "video/mp4" });
    if (!r.ok || !r.uploadUrl) return rej(Object.assign(new Error(r.error || "تعذر تجهيز الرفع"), { unconfigured: Boolean(r.unconfigured) }));
    const x = new XMLHttpRequest();
    x.open("PUT", r.uploadUrl);
    x.setRequestHeader("Content-Type", file.type || "video/mp4");
    x.upload.onprogress = (e) => e.total && onP(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? res(r.publicUrl) : rej(new Error("فشل رفع الملف إلى التخزين السحابي (HTTP " + x.status + ")")));
    x.onerror = () => rej(new Error("تعذر الاتصال بـ Cloudflare R2"));
    x.send(file);
  });
}

async function uploadVideoChunked({ file, f, autoThumb, onP }) {
  if (file.size > MAX_CHUNKED_VIDEO_BYTES) {
    throw new Error("حجم الفيديو أكبر من 1GB. فعّل Cloudflare R2 أو ضع رابط فيديو مباشر (Drive / YouTube / ok.ru / MP4).");
  }
  const init = await J("/api/episodes", "POST", {
    animeId: f.animeId,
    season: f.season,
    num: f.num,
    title: f.title,
    description: f.description,
    publishAt: f.publishAt,
    thumbnailUrl: f.thumbnailUrl || autoThumb || "",
    hqUrl: f.hqUrl || "",
    chunked: true,
    sizeBytes: file.size,
    mimeType: file.type || "",
    fileName: file.name || "episode.mp4",
  });
  if (!init.ok || !init.id) {
    throw new Error(init.error || "تعذر إنشاء الحلقة للرفع المباشر");
  }

  const totalChunks = Math.max(1, Math.ceil(file.size / VIDEO_CHUNK_BYTES));
  let uploadedBytes = 0;

  async function sendOne(idx, done) {
    const start = idx * VIDEO_CHUNK_BYTES;
    const end = Math.min(file.size, start + VIDEO_CHUNK_BYTES);
    const b64 = await blobToBase64(file.slice(start, end));
    let res = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await J("/api/episodes/chunk", "POST", {
        episodeId: init.id,
        idx,
        data: b64,
        done,
        totalBytes: file.size,
        ...(done && (f.thumbnailUrl || autoThumb) ? { thumbnailUrl: f.thumbnailUrl || autoThumb } : {}),
      });
      if (res.ok) break;
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
    }
    if (!res?.ok) {
      throw new Error(res?.error || "فشل رفع جزء من الفيديو");
    }
    uploadedBytes += end - start;
    onP(Math.min(99, Math.round((uploadedBytes / file.size) * 100)), uploadedBytes, file.size);
  }

  try {
    // Upload chunks 0..N-2 in parallel batches of 3 for 3x faster large uploads
    const BATCH = 3;
    const lastIdx = totalChunks - 1;
    for (let base = 0; base < lastIdx; base += BATCH) {
      const jobs = [];
      for (let i = base; i < Math.min(base + BATCH, lastIdx); i++) {
        jobs.push(sendOne(i, false));
      }
      await Promise.all(jobs);
    }
    // Upload final chunk with done: true only after every earlier chunk succeeded
    await sendOne(lastIdx, true);
    onP(100, file.size, file.size);
  } catch (err) {
    await J("/api/episodes/" + init.id, "PATCH", { uploadStatus: "failed", uploadError: err?.message || "فشل رفع جزء من الفيديو" });
    throw err;
  }
  return init.id;
}

export default function EpisodeManager({ anime, reload }) {
  const [mode, setMode] = useState("device");
  const [f, setF] = useState({ animeId: "", season: 1, num: "", title: "", description: "", publishAt: "", videoUrl: "", hqUrl: "", thumbnailUrl: "" });
  const [file, setFile] = useState(null);
  const { confirm: askConfirm } = useConfirm();
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [upInfo, setUpInfo] = useState("");
  const [up, setUp] = useState(null);
  const [edit, setEdit] = useState(null);
  const tusRef = useRef(null), poll = useRef(null), pick = useRef(null), pickFor = useRef(null);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const say = (t, err = false) => { setMsg(t); setIsErr(err); };

  useEffect(() => () => clearInterval(poll.current), []);
  useEffect(() => {
    const h = (e) => { if (up?.state === "uploading" || (pct > 0 && pct < 100)) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [up?.state, pct]);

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
    if (!f.animeId) return say("اختر الأنمي أولًا (أضفه من تبويب «➕ الأنمي» لو لم يكن موجودًا)", true);
    if (!f.num || +f.num <= 0) return say("أدخل رقم الحلقة", true);

    if (mode === "device") {
      if (!file) return say("اختر ملف الفيديو من جهازك (MP4 أو WebM)", true);
      const bad = validVideo({ name: file.name, type: file.type, size: file.size });
      if (bad) return say(bad, true);
      setBusy(true);
      setPct(1);
      try {
        const autoThumb = f.thumbnailUrl.trim() ? "" : await captureVideoThumb(file);
        // 1) Try Cloudflare R2 first when configured (unlimited size, fastest CDN)
        let videoUrl = "";
        try {
          videoUrl = await uploadToR2(file, setPct);
        } catch {
          videoUrl = "";
        }

        if (videoUrl) {
          const c = await J("/api/episodes", "POST", { ...f, videoUrl, thumbnailUrl: f.thumbnailUrl || autoThumb });
          if (!c.ok) throw new Error(c.error || "تعذر حفظ الحلقة");
        } else {
          // 2) Automatic fallback: direct chunked upload (up to 250 MB, 2MB chunks with retries, streams via HTTP 206!)
          say("جاري رفع الفيديو مباشرة من جهازك بجودة عالية على أجزاء… لا تغلق الصفحة");
          await uploadVideoChunked({
            file,
            f,
            autoThumb,
            onP: (p, sent, tot) => {
              setPct(p);
              if (sent && tot) {
                setUpInfo(`${(sent / 1048576).toFixed(1)} / ${(tot / 1048576).toFixed(1)} MB`);
              }
            },
          });
        }

        setF({ ...f, num: "", title: "", description: "", videoUrl: "", hqUrl: "", thumbnailUrl: "" });
        setFile(null);
        setPct(0);
        setUpInfo("");
        say("✅ تم رفع الفيديو ونشر الحلقة بنجاح وإرسال الإشعار للأعضاء!");
        reload();
      } catch (e) {
        setPct(0);
        setUpInfo("");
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
  async function del(e) {
    const ok = await askConfirm({
      title: "حذف الحلقة",
      message: "سيتم حذف الحلقة وملف الفيديو نهائيًا ولا يمكن التراجع.",
      detail: `حلقة ${e.num}${e.title ? " • " + e.title : ""}`,
      danger: true,
      confirmText: "حذف الحلقة",
    });
    if (!ok) return;
    const r = await J("/api/episodes/" + e.id, "DELETE");
    say(r.ok ? "تم حذف الحلقة" : r.error, !r.ok);
    reload();
  }
  const needFile = (id, route) => { pickFor.current = { id, route }; pick.current.value = ""; pick.current.click(); };

  const eps = anime.flatMap((a) => (a.episodes || []).map((e) => ({ ...e, a }))).sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
  const active = (id) => up && up.id === id;

  return (
    <div className="box">
      <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
        <h3 style={{ margin: 0 }}>📤 رفع ونشر حلقة</h3>
        <div className="row" style={{ margin: 0 }}>
          <button type="button" className={"btn s " + (mode === "device" ? "c" : "g")} onClick={() => { setMode("device"); setMsg(""); }}>
            📤 رفع من الجهاز
          </button>
          <button type="button" className={"btn s " + (mode === "url" ? "c" : "g")} onClick={() => { setMode("url"); setMsg(""); }}>
            🔗 رابط فيديو
          </button>
          <button type="button" className={"btn s " + (mode === "stream" ? "p" : "g")} onClick={() => { setMode("stream"); setMsg(""); }}>
            ☁ Cloudflare Stream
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

      {mode === "device" && (
        <>
          <p className="hint" style={{ margin: "4px 0 8px" }}>
            يرفع الفيديو من جهازك مباشرةً بأعلى جودة (<b>MP4 / WebM</b>) حتى <b>1GB</b> للحلقة الواحدة! بيستخدم <b>Cloudflare R2</b> تلقائيًا لو مفعّل (مجاني 10GB وأسرع بكتير للحلقات الكبيرة)، أو رفع متوازي على أجزاء (3× أسرع) مع إعادة محاولة تلقائية.
          </p>
          <div className="row" style={{ marginBottom: 6 }}>
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط جودة عالية 1080p / 4K إضافي (اختياري)" value={f.hqUrl} onChange={set("hqUrl")} />
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط صورة مصغرة (اختياري)" value={f.thumbnailUrl} onChange={set("thumbnailUrl")} />
          </div>
          <div className="row">
            <label className="btn g s file-btn">
              {file ? `🎬 ${file.name} (${(file.size / 1024 / 1024).toFixed(1)}MB)` : "📂 اختر فيديو MP4 / WebM"}
              <input type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
            {file && <button type="button" className="btn g s" onClick={() => setFile(null)}>إزالة</button>}
            <label className="hint">موعد النشر <input type="datetime-local" value={f.publishAt} onChange={set("publishAt")} /></label>
            <button className="btn c" disabled={busy} onClick={start}>{busy ? `جاري الرفع ${pct}%${upInfo ? ` (${upInfo})` : ""}` : "🚀 رفع ونشر فورًا"}</button>
          </div>
          {pct > 0 && pct < 100 && (
            <div style={{ margin: "8px 0" }}>
              <div style={{ background: "#090924", borderRadius: 8, overflow: "hidden", height: 14 }}>
                <div style={{ width: pct + "%", height: "100%", background: "linear-gradient(90deg,var(--cyan),var(--pink))", transition: "width .25s" }} />
              </div>
              {upInfo && <span className="hint" style={{ fontSize: 11.5 }}>{upInfo} • {pct}%</span>}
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
          <input dir="ltr" style={{ width: "100%", margin: "6px 0", textAlign: "left" }} placeholder="رابط الفيديو https://... (MP4 / WebM / M3U8 / Google Drive / YouTube / ok.ru)" value={f.videoUrl} onChange={set("videoUrl")} />
          <div className="row">
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط جودة عالية 1080p (اختياري)" value={f.hqUrl} onChange={set("hqUrl")} />
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط صورة مصغرة (اختياري)" value={f.thumbnailUrl} onChange={set("thumbnailUrl")} />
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
          {e.thumbnailUrl || e.a.cover ? (
            <img src={e.thumbnailUrl || e.a.cover} alt="" style={{ width: 80, height: 46, objectFit: "cover", borderRadius: 6 }} />
          ) : (
            <span style={{ width: 80, height: 46, borderRadius: 6, background: "#090924", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>🧣</span>
          )}
          <div style={{ flex: 1, minWidth: 180 }}>
            <b>{e.a.title}</b> — م{e.season} ح{e.num} {e.title && "• " + e.title}
            {e.hidden && <span className="tag bad" style={{ marginInlineStart: 6 }}>مخفية</span>}
            <br />
            <span className="hint">
              {new Date(e.publishAt) > new Date() ? "مجدولة • " : ""}
              {e.sizeBytes > 0 ? `${(e.sizeBytes / 1024 / 1024).toFixed(1)}MB • ` : ""}
              {e.duration ? Math.round(e.duration / 60) + " دقيقة" : ""}
              {e.uploadError ? " • " + e.uploadError : ""}
            </span>
          </div>
          <span className="tag" style={{ borderColor: COL[e.uploadStatus] }}>{LBL[e.uploadStatus] || e.uploadStatus}</span>
          {e.uploadStatus === "uploading" && !active(e.id) && e.streamUid && <button className="btn s p" onClick={() => needFile(e.id, "/api/stream/resume")}>استكمال الرفع</button>}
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
          <input dir="ltr" style={{ width: "100%", margin: "6px 0", textAlign: "left" }} value={edit.videoUrl?.startsWith("/api/episodes/stream/") ? "" : edit.videoUrl} placeholder={edit.videoUrl?.startsWith("/api/episodes/stream/") ? "(فيديو مرفوع من الجهاز — اتركه فارغًا للإبقاء عليه)" : "رابط الفيديو https://..."} onChange={(e) => setEdit({ ...edit, videoUrl: e.target.value })} />
          <input dir="ltr" style={{ width: "100%", margin: "6px 0", textAlign: "left" }} placeholder="رابط جودة عالية 1080p (اختياري)" value={edit.hqUrl} onChange={(e) => setEdit({ ...edit, hqUrl: e.target.value })} />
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
