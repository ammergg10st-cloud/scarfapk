"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { compressImage } from "@/lib/image";
import {
  ALLOWED_WORK_ACCEPT,
  formatBytes,
  inferWorkMime,
  MAX_WORK_FILE_BYTES,
  WORK_CHUNK_BYTES,
  workMediaBadge,
  workMediaCategory,
} from "@/lib/works.mjs";
import { useConfirm } from "./ConfirmProvider";

const KINDS = ["تصميم", "رسم", "مونتاج", "دوبلاج", "كتابة", "ترجمة", "موسيقى", "أخرى"];

const KIND_UPLOAD_HINT = {
  تصميم: "🖼️ رفع تصميم / صورة (JPG / PNG / WebP / GIF / PSD)",
  رسم: "🎨 رفع رسمة / صورة (JPG / PNG / WebP / GIF)",
  مونتاج: "🎬 رفع فيديو مونتاج (MP4 / WebM / MOV حتى 40MB)",
  دوبلاج: "🎧 رفع دوبلاج (فيديو أو صوت MP3 / WAV / M4A حتى 40MB)",
  كتابة: "📄 رفع ملف كتابة (PDF / TXT / DOCX أو صورة حتى 40MB)",
  ترجمة: "📝 رفع ملف ترجمة (SRT / ASS / VTT / PDF / TXT حتى 40MB)",
  موسيقى: "🎵 رفع مقطع صوتي (MP3 / WAV / M4A / OGG / فيديو حتى 40MB)",
  أخرى: "📁 رفع أي ملف (صورة / فيديو / صوت / PDF / مستند حتى 40MB)",
};

const J = (u, m = "GET", b) =>
  fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => ({
    ok: r.ok,
    ...(await r.json().catch(() => ({}))),
  }));

const blobToBase64 = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const idx = s.indexOf(",");
      res(idx >= 0 ? s.slice(idx + 1) : s);
    };
    r.onerror = () => rej(new Error("تعذر قراءة الملف من الجهاز"));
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
      const timer = setTimeout(() => finish(""), 4000);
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
          const w = 520;
          const h = vid.videoWidth && vid.videoHeight ? Math.round((vid.videoHeight / vid.videoWidth) * w) : 300;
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

async function uploadWorkFileChunks({ workId, file, hidden = false, publish = true, onProgress }) {
  const totalChunks = Math.max(1, Math.ceil(file.size / WORK_CHUNK_BYTES));
  const mime = inferWorkMime(file.type, file.name);
  for (let idx = 0; idx < totalChunks; idx++) {
    const start = idx * WORK_CHUNK_BYTES;
    const end = Math.min(file.size, start + WORK_CHUNK_BYTES);
    const data = await blobToBase64(file.slice(start, end));
    const done = idx === totalChunks - 1;
    const r = await J("/api/works/chunk", "POST", {
      workId,
      idx,
      data,
      done,
      publish,
      hidden,
      mediaName: file.name,
      mediaMime: mime,
      totalBytes: file.size,
    });
    if (!r.ok) {
      throw new Error(r.error || "تعذر رفع جزء من الملف");
    }
    onProgress?.(Math.round(((idx + 1) / totalChunks) * 100));
  }
}

function fileIcon(mime = "", name = "") {
  const cat = workMediaCategory(mime, name);
  if (cat === "video") return "🎬";
  if (cat === "audio") return "🎵";
  if (cat === "pdf") return "📄";
  if (cat === "image") return "🖼️";
  return "📎";
}

export default function WorksManager({ userId, initialWorks = [] }) {
  const { confirm: askConfirm } = useConfirm();
  const [works, setWorks] = useState(initialWorks);
  const [f, setF] = useState({ title: "", description: "", kind: "تصميم", image: "", link: "" });
  const [mediaFile, setMediaFile] = useState(null);
  const [edit, setEdit] = useState(null);
  const [editFile, setEditFile] = useState(null);
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [pct, setPct] = useState(0);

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

  async function pickAnyFile(file) {
    if (!file) return;
    const mime = inferWorkMime(file.type, file.name);
    if (file.size > MAX_WORK_FILE_BYTES) {
      return say("الحد الأقصى لحجم الملف المرفوع مباشرة هو 40MB (أو ضع رابط خارجي).", true);
    }
    // Images automatically compress directly into work.image preview!
    if (mime.startsWith("image/") && file.size < 12 * 1024 * 1024) {
      await pickImage(file, (url) => setF((cur) => ({ ...cur, image: url })));
      setMediaFile(null);
      return;
    }
    setMediaFile(file);
    if (!f.title.trim()) {
      const baseTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 80);
      if (baseTitle) setF((cur) => ({ ...cur, title: cur.title || baseTitle }));
    }
    if (mime.startsWith("video/") && !f.image) {
      say("جاري التقاط صورة مصغّرة من الفيديو…");
      const thumb = await captureVideoThumb(file);
      if (thumb) setF((cur) => (cur.image ? cur : { ...cur, image: thumb }));
    }
    say(`✅ تم اختيار الملف: ${file.name} (${formatBytes(file.size)}) — اضغط «نشر العمل» لرفعه!`);
  }

  async function addWork() {
    if (!f.title.trim()) return say("اكتب عنوان العمل أولًا", true);
    setBusy(true);
    setPct(0);
    try {
      const hasChunkedFile = Boolean(mediaFile);
      const r = await J("/api/works", "POST", {
        ...f,
        chunked: hasChunkedFile,
        mediaMime: mediaFile ? inferWorkMime(mediaFile.type, mediaFile.name) : "",
        mediaName: mediaFile ? mediaFile.name : "",
      });
      if (!r.ok || !r.id) {
        setBusy(false);
        return say(r.error || "تعذر نشر العمل", true);
      }

      if (mediaFile) {
        say(`جاري رفع الملف «${mediaFile.name}»…`);
        try {
          await uploadWorkFileChunks({
            workId: r.id,
            file: mediaFile,
            hidden: false,
            publish: true,
            onProgress: (p) => setPct(p),
          });
        } catch (err) {
          // Clean up incomplete placeholder work so nothing stays broken
          await J("/api/works?id=" + encodeURIComponent(r.id), "DELETE").catch(() => {});
          setBusy(false);
          setPct(0);
          return say(err.message || "فشل رفع الملف", true);
        }
      }

      setF({ title: "", description: "", kind: f.kind, image: "", link: "" });
      setMediaFile(null);
      setPct(0);
      say("✅ تم نشر عملك بنجاح! يظهر الآن في بروفايلك وصفحة الأعضاء والمبدعين.");
      reload();
    } catch (e) {
      say(e?.message || "حدث خطأ غير متوقع", true);
    }
    setBusy(false);
  }

  async function saveEdit() {
    if (!edit?.title?.trim()) return say("اكتب عنوان العمل", true);
    setBusy(true);
    setPct(0);
    const r = await J("/api/works", "PATCH", edit);
    if (!r.ok) {
      setBusy(false);
      return say(r.error || "تعذر الحفظ", true);
    }
    if (editFile) {
      try {
        say(`جاري رفع الملف الجديد «${editFile.name}»…`);
        await uploadWorkFileChunks({
          workId: edit.id,
          file: editFile,
          hidden: Boolean(edit.hidden),
          publish: false,
          onProgress: (p) => setPct(p),
        });
      } catch (err) {
        setBusy(false);
        setPct(0);
        return say(err.message || "تعذر رفع الملف الجديد", true);
      }
    }
    setBusy(false);
    setPct(0);
    setEdit(null);
    setEditFile(null);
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

  const uploadHint = KIND_UPLOAD_HINT[f.kind] || KIND_UPLOAD_HINT["أخرى"];

  return (
    <div className="box" style={{ borderColor: "var(--pink)" }}>
      <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
        <div>
          <h3 style={{ margin: 0 }}>🎨 أعمالي وإبداعاتي ({works.length})</h3>
          <span className="hint">ارفع صورك، فيديوهاتك، صوتياتك، ملفات PDF، ترجمة أو كتابات مباشرة من جهازك!</span>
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
        <input dir="ltr" style={{ textAlign: "left" }} placeholder="رابط خارجي اختياري (https://...)" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
      </div>

      <textarea
        style={{ width: "100%", margin: "8px 0" }}
        rows={2}
        maxLength={600}
        placeholder="وصف قصير عن العمل…"
        value={f.description}
        onChange={(e) => setF({ ...f, description: e.target.value })}
      />

      {/* Primary All-File Upload Bar */}
      <div
        className="row"
        style={{
          margin: "0 0 8px",
          padding: "10px 12px",
          borderRadius: 14,
          background: "#ffffff08",
          border: "1px dashed color-mix(in srgb,var(--cyan) 50%,var(--line))",
          gap: 8,
        }}
      >
        <label className="btn p s file-btn" style={{ flexShrink: 0 }}>
          {busy ? "جاري الرفع…" : "📁 رفع ملف من الجهاز"}
          <input
            type="file"
            accept={ALLOWED_WORK_ACCEPT}
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) await pickAnyFile(file);
            }}
          />
        </label>
        <span className="hint" style={{ fontSize: 12, flex: 1, minWidth: 160 }}>
          {uploadHint}
        </span>
      </div>

      {mediaFile && (
        <div
          className="row"
          style={{
            margin: "0 0 8px",
            padding: "8px 12px",
            borderRadius: 12,
            background: "#0b1a2e",
            border: "1px solid var(--cyan)",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontSize: 13, wordBreak: "break-word" }}>
            {fileIcon(mediaFile.type, mediaFile.name)} <b>{mediaFile.name}</b>{" "}
            <small className="hint">({formatBytes(mediaFile.size)})</small>
          </span>
          <button type="button" className="btn g s" disabled={busy} onClick={() => setMediaFile(null)}>
            ✕ إزالة الملف
          </button>
        </div>
      )}

      {busy && pct > 0 && (
        <div style={{ margin: "6px 0" }}>
          <div style={{ height: 8, borderRadius: 99, background: "#ffffff18", overflow: "hidden" }}>
            <div style={{ width: `${pct}%`, height: "100%", background: "linear-gradient(90deg,var(--cyan),var(--pink))", transition: "width .2s ease" }} />
          </div>
          <span className="hint" style={{ fontSize: 11 }}>جاري رفع الملف: {pct}%</span>
        </div>
      )}

      <div className="row">
        <label className="btn g s file-btn">
          {imgBusy ? "جاري التجهيز…" : "🖼 رفع غلاف / صورة"}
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
          {works.map((w) => {
            const badge = workMediaBadge(w);
            return (
              <div key={w.id} className="dl-card" style={{ padding: 0, overflow: "hidden" }}>
                {w.image ? (
                  <Link href={`/work/${w.id}`} style={{ display: "block", position: "relative" }}>
                    <img src={w.image} alt={w.title} style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }} />
                    {badge && (
                      <span className="tag gold" style={{ position: "absolute", bottom: 8, insetInlineStart: 8, fontSize: 11, background: "#07071acc" }}>
                        {badge.icon} {badge.label}
                      </span>
                    )}
                  </Link>
                ) : badge ? (
                  <Link
                    href={`/work/${w.id}`}
                    style={{
                      height: 110,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                      fontSize: 32,
                      background: "linear-gradient(135deg,color-mix(in srgb,var(--accent2) 30%,var(--card)),var(--bg))",
                    }}
                  >
                    <span>{badge.icon}</span>
                    <span className="hint" style={{ fontSize: 11 }}>{w.mediaName || badge.label}</span>
                  </Link>
                ) : null}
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
                    <button
                      type="button"
                      className="btn g s"
                      onClick={() => {
                        setEditFile(null);
                        setEdit({
                          id: w.id,
                          title: w.title,
                          description: w.description,
                          kind: w.kind,
                          link: w.link || "",
                          hidden: Boolean(w.hidden),
                          mediaName: w.mediaName || "",
                        });
                      }}
                    >
                      ✏ تعديل
                    </button>
                    <button type="button" className="btn g s" onClick={() => toggleHide(w)}>{w.hidden ? "👁 إظهار" : "🙈 إخفاء"}</button>
                    <button type="button" className="btn g s" style={{ color: "#ff8da1" }} onClick={() => del(w)}>🗑 حذف</button>
                  </div>
                </div>
              </div>
            );
          })}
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
          <div className="row" style={{ margin: "6px 0" }}>
            <label className="btn g s file-btn">
              📁 {editFile ? editFile.name : edit.mediaName ? "استبدال الملف المرفوع" : "رفع ملف للعمل"}
              <input
                type="file"
                accept={ALLOWED_WORK_ACCEPT}
                onChange={(e) => {
                  const fl = e.target.files?.[0];
                  e.target.value = "";
                  if (!fl) return;
                  if (fl.size > MAX_WORK_FILE_BYTES) {
                    return say("الحد الأقصى لحجم الملف هو 40MB", true);
                  }
                  setEditFile(fl);
                }}
              />
            </label>
            {edit.mediaName && !editFile && (
              <button type="button" className="btn g s" style={{ color: "#ff8da1" }} onClick={() => setEdit({ ...edit, clearMedia: true, mediaName: "" })}>
                حذف الملف الحالي
              </button>
            )}
          </div>
          <div className="row">
            <input style={{ flex: 1 }} placeholder="الرابط الخارجي" value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} />
            <button type="button" className="btn c s" disabled={busy} onClick={saveEdit}>
              {busy ? "جاري الحفظ…" : "حفظ"}
            </button>
            <button type="button" className="btn g s" onClick={() => { setEdit(null); setEditFile(null); }}>إلغاء</button>
          </div>
        </div>
      )}
    </div>
  );
}
