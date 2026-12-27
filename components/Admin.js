"use client";
import { useState, useEffect } from "react";
import EpisodeManager from "./EpisodeManager";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/roles.mjs";
import { compressImage } from "@/lib/image";
import { AUDIO_CHUNK_BYTES, MAX_CHUNKED_AUDIO_BYTES } from "@/lib/music.mjs";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories.mjs";
import { FRAMES, BANNER_DECOS, PAID_FRAME_KEYS, PAID_BANNER_KEYS, PAID_BANNER_FX_KEYS, UNIQUE_FRAME_KEYS, UNIQUE_BANNER_KEYS, UNIQUE_BANNER_FX_KEYS } from "@/lib/themes";
import { BANNER_FX } from "@/lib/profile-meta.mjs";
import CategoryPicker from "./CategoryPicker";
import ImagePreview from "./ImagePreview";
import { useConfirm } from "./ConfirmProvider";

const CATS = CATEGORIES;
const J = (u, m = "GET", b) =>
  fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || "حدث خطأ" };
  });

const imgToDataUrl = (file, maxW = 480) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const scale = Math.min(1, maxW / i.width);
        const c = document.createElement("canvas");
        c.width = Math.round(i.width * scale);
        c.height = Math.round(i.height * scale);
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.8));
      };
      i.onerror = rej;
      i.src = r.result;
    };
    r.onerror = rej;
    r.readAsDataURL(file);
  });

async function uploadMedia(file, onP, allowInlineImage = false, purpose = "") {
  const r = await J("/api/upload", "POST", { name: file.name, type: file.type, purpose });
  if (r.error || !r.uploadUrl) {
    if (allowInlineImage && String(file.type || "").startsWith("image/")) {
      return await imgToDataUrl(file);
    }
    throw new Error(r.error || "فشل تجهيز الرفع");
  }
  await new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open("PUT", r.uploadUrl);
    x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    x.upload.onprogress = (e) => e.total && onP(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? res() : rej(new Error("upload")));
    x.onerror = rej;
    x.send(file);
  });
  return r.publicUrl;
}

const PDF_CHUNK_BYTES = 1024 * 1024;
const MAX_PDF_BYTES = 25 * 1024 * 1024;

async function uploadMangaPdfChunked({ file, mangaId, num, title, onProgress }) {
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("الحد الأقصى لملف الـ PDF المرفوع مباشرة هو 25MB (أو ضع رابط Google Drive).");
  }
  const init = await J("/api/manga/chapters", "POST", {
    mangaId,
    num,
    title,
    chunkedPdf: true,
    sizeBytes: file.size,
  });
  if (init.error || !init.id) {
    throw new Error(init.error || "تعذر تجهيز رفع ملف الـ PDF");
  }
  const totalChunks = Math.max(1, Math.ceil(file.size / PDF_CHUNK_BYTES));
  for (let idx = 0; idx < totalChunks; idx++) {
    const start = idx * PDF_CHUNK_BYTES;
    const end = Math.min(file.size, start + PDF_CHUNK_BYTES);
    const data = await fileToBase64(file.slice(start, end));
    const r = await J("/api/manga/chapters/chunk", "POST", {
      chapterId: init.id,
      idx,
      data,
      totalBytes: file.size,
      done: idx === totalChunks - 1,
    });
    if (r.error) throw new Error(r.error);
    onProgress?.(Math.round(((idx + 1) / totalChunks) * 100));
  }
  return init;
}

const fileToDataUrl = (file) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error("تعذر قراءة الملف"));
    r.readAsDataURL(file);
  });

const fileToBase64 = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const idx = s.indexOf(",");
      res(idx >= 0 ? s.slice(idx + 1) : s);
    };
    r.onerror = () => rej(new Error("تعذر قراءة الملف"));
    r.readAsDataURL(blob);
  });

async function uploadTrackChunked({ file, title, artist, album, albumId = null, cover, lyrics, onProgress }) {
  if (file.size > MAX_CHUNKED_AUDIO_BYTES) {
    throw new Error("الحد الأقصى للرفع المباشر بدون Cloudflare R2 هو 25MB.");
  }
  const init = await J("/api/music", "POST", {
    title,
    artist,
    album,
    albumId,
    cover,
    lyrics,
    chunked: true,
    sizeBytes: file.size,
    mimeType: file.type || "",
    fileName: file.name || "audio.mp3",
  });
  if (init.error || !init.id) {
    throw new Error(init.error || "تعذر تجهيز رفع الصوت");
  }
  const totalChunks = Math.max(1, Math.ceil(file.size / AUDIO_CHUNK_BYTES));
  for (let idx = 0; idx < totalChunks; idx++) {
    const start = idx * AUDIO_CHUNK_BYTES;
    const end = Math.min(file.size, start + AUDIO_CHUNK_BYTES);
    const slice = file.slice(start, end);
    const b64 = await fileToBase64(slice);
    const done = idx === totalChunks - 1;
    const res = await J("/api/music/chunk", "POST", {
      trackId: init.id,
      idx,
      data: b64,
      done,
      hidden: false,
      totalBytes: file.size,
    });
    if (res.error) {
      await J("/api/music?id=" + encodeURIComponent(init.id), "DELETE").catch(() => {});
      throw new Error(res.error || "فشل رفع جزء من الملف");
    }
    onProgress(Math.round(((idx + 1) / totalChunks) * 100));
  }
  return init;
}

const dateInputVal = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "");
const isVidTrack = (url) => /^data:video\//i.test(url || "") || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url || "");

const ACT_LBL = { create: "أضاف", update: "عدّل", hide: "أخفى", show: "أظهر", delete: "حذف" };
const ENT_LBL = {
  anime: "أنمي",
  episode: "حلقة",
  manga: "مانجا",
  chapter: "فصل مانجا",
  music: "صوت/موسيقى",
  news: "خبر",
  event: "حدث/مسابقة",
  ad: "إعلان",
  work: "عمل عضو",
  discord: "ديسكورد",
};

export default function Admin({ me, initialTab = "" }) {
  const perms = me?.perms || [];
  const isSuper = !!me?.isAdmin || perms.includes("*");
  const has = (p) => isSuper || perms.includes(p);

  const tabs = [
    has("anime:create") && ["anime", "➕ الأنمي"],
    has("episodes:upload") && ["ep", "📤 رفع حلقة"],
    has("manga:manage") && ["manga", "📚 المانجا"],
    has("music:manage") && ["music", "🎵 الموسيقى"],
    has("news:manage") && ["news", "📣 الأخبار"],
    isSuper && ["events", "🏆 المسابقات والأحداث"],
    has("ads:manage") && ["ads", "💰 الإعلانات"],
    isSuper && ["discord", "💬 ديسكورد التيم"],
    isSuper && ["activity", "📜 سجل النشاط"],
    has("users:view") && ["users", "👥 المستخدمون"],
    has("payments:manage") && ["pay", "💳 الدفع"],
  ].filter(Boolean);

  const { confirm: askConfirm, prompt: askPrompt } = useConfirm();
  const startTab = tabs.some(([k]) => k === initialTab) ? initialTab : tabs[0]?.[0] || "anime";
  const [tab, setTab] = useState(startTab);
  const [anime, setAnime] = useState([]);
  const [manga, setManga] = useState([]);
  const [users, setUsers] = useState([]);
  const [pays, setPays] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [alForm, setAlForm] = useState({ title: "", artist: "", description: "", cover: "" });
  const [alCoverFile, setAlCoverFile] = useState(null);
  const [editAlbum, setEditAlbum] = useState(null);
  const [editAlbumCoverFile, setEditAlbumCoverFile] = useState(null);
  const [news, setNews] = useState([]);
  const [events, setEvents] = useState([]);
  const [ads, setAds] = useState([]);
  const [prog, setProg] = useState(0);
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);

  const [a, setA] = useState({ title: "", orig: "", seriesGroup: "", description: "", year: "", category: "أكشن", type: "series", status: "مستمر", coverUrl: "" });
  const [cover, setCover] = useState(null);
  const [editAnime, setEditAnime] = useState(null);
  const [editAnimeCover, setEditAnimeCover] = useState(null);

  const [mg, setMg] = useState({ title: "", orig: "", description: "", category: "أكشن", status: "مستمر", coverUrl: "" });
  const [mgCover, setMgCover] = useState(null);
  const [editManga, setEditManga] = useState(null);
  const [editMangaCover, setEditMangaCover] = useState(null);
  const [ch, setCh] = useState({ mangaId: "", num: "", title: "", pages: "", mode: "images", pdfUrl: "" });
  const [chFiles, setChFiles] = useState([]);
  const [chPdfFile, setChPdfFile] = useState(null);

  const [tr, setTr] = useState({ title: "", artist: "", album: "", albumId: "", cover: "", lyrics: "", url: "", file: null });
  const [trCoverFile, setTrCoverFile] = useState(null);
  const [editTrack, setEditTrack] = useState(null);
  const [editTrackCoverFile, setEditTrackCoverFile] = useState(null);

  const [nwText, setNwText] = useState("");
  const [editNews, setEditNews] = useState(null);

  const [ev, setEv] = useState({ title: "", description: "", prize: "", kind: "contest", link: "", startsAt: "", endsAt: "" });
  const [evBanner, setEvBanner] = useState(null);
  const [editEv, setEditEv] = useState(null);
  const [editEvBanner, setEditEvBanner] = useState(null);

  const [discordCfg, setDiscordCfg] = useState({ enabled: false, url: "", label: "ديسكورد التيم", visibility: "team", allowedUserIds: [] });
  const [decoGrant, setDecoGrant] = useState(null); // { userId, userName, frameKey, amount, unit, permanent }
  const [userDecos, setUserDecos] = useState([]);
  const [uniqueOwners, setUniqueOwners] = useState({});
  const [discordSearch, setDiscordSearch] = useState("");
  const [activity, setActivity] = useState({ logs: [], summary: [], interactions: [] });
  const [actFilter, setActFilter] = useState("");
  const [actView, setActView] = useState("uploads");
  const [reactFilter, setReactFilter] = useState("");

  const [ad, setAd] = useState({ title: "", url: "", slot: "home", file: null });
  const [editAd, setEditAd] = useState(null);

  const say = (t, err = false) => {
    setMsg(t);
    setIsErr(err);
    setTimeout(() => setMsg(""), 4500);
  };

  const load = async () => {
    const tasks = [];
    if (has("anime:create") || has("episodes:upload")) tasks.push(J("/api/anime").then((r) => Array.isArray(r) && setAnime(r)));
    if (has("manga:manage")) tasks.push(J("/api/manga").then((r) => Array.isArray(r) && setManga(r)));
    if (has("music:manage")) tasks.push(J("/api/music").then((r) => Array.isArray(r) && setTracks(r)));
    if (has("music:manage")) tasks.push(J("/api/albums").then((r) => Array.isArray(r) && setAlbums(r)));
    if (has("news:manage")) tasks.push(J("/api/news").then((r) => Array.isArray(r) && setNews(r)));
    if (isSuper) tasks.push(J("/api/events").then((r) => Array.isArray(r) && setEvents(r)));
    if (isSuper) tasks.push(J("/api/settings/discord").then((r) => r && !r.error && setDiscordCfg({ enabled: !!r.enabled, url: r.url || "", label: r.label || "ديسكورد التيم", visibility: r.visibility || "team", allowedUserIds: Array.isArray(r.allowedUserIds) ? r.allowedUserIds : [] })));
    if (isSuper) tasks.push(J("/api/admin/activity").then((r) => r && Array.isArray(r.logs) && setActivity(r)));
    if (has("ads:manage")) tasks.push(J("/api/ads").then((r) => Array.isArray(r) && setAds(r)));
    if (has("users:view")) tasks.push(J("/api/admin/users").then((r) => Array.isArray(r) && setUsers(r)));
    if (has("payments:manage")) tasks.push(J("/api/payments").then((r) => Array.isArray(r) && setPays(r)));
    await Promise.all(tasks);
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { if (initialTab && tabs.some(([k]) => k === initialTab)) setTab(initialTab); }, [initialTab]);

  async function addAnime() {
    if (!a.title.trim()) return say("اكتب اسم الأنمي أولًا", true);
    try {
      const c = cover
        ? await compressImage(cover, { maxW: 520, maxH: 740, maxBytes: 420000 })
        : /^https?:\/\//i.test(a.coverUrl.trim())
        ? a.coverUrl.trim()
        : "";
      const r = await J("/api/anime", "POST", { ...a, cover: c });
      if (r.error) return say(r.error, true);
      setA({ ...a, title: "", orig: "", seriesGroup: "", description: "", year: "", coverUrl: "" });
      setCover(null);
      setProg(0);
      say("✅ تمت إضافة الأنمي بنجاح مع الغلاف!");
      load();
    } catch (e) {
      setProg(0);
      say(e.message || "فشل الرفع", true);
    }
  }

  async function saveEditAnime() {
    try {
      const d = { ...editAnime };
      if (editAnimeCover) d.cover = await compressImage(editAnimeCover, { maxW: 520, maxH: 740, maxBytes: 420000 });
      const r = await J("/api/anime/" + d.id, "PATCH", d);
      if (r.error) return say(r.error, true);
      setEditAnime(null);
      setEditAnimeCover(null);
      setProg(0);
      say("✅ تم تعديل الأنمي");
      load();
    } catch (e) {
      say(e.message || "فشل الحفظ", true);
    }
  }

  async function addManga() {
    if (!mg.title.trim()) return say("اكتب اسم المانجا أولًا", true);
    try {
      const c = mgCover
        ? await compressImage(mgCover, { maxW: 520, maxH: 740, maxBytes: 420000 })
        : /^https?:\/\//i.test((mg.coverUrl || "").trim())
        ? mg.coverUrl.trim()
        : "";
      const r = await J("/api/manga", "POST", { ...mg, cover: c });
      if (r.error) return say(r.error, true);
      setMg({ ...mg, title: "", orig: "", description: "", coverUrl: "" });
      setMgCover(null);
      setProg(0);
      say("✅ تمت إضافة المانجا بنجاح مع الغلاف!");
      load();
    } catch (e) {
      setProg(0);
      say(e.message || "فشل الرفع", true);
    }
  }

  async function saveEditManga() {
    try {
      const d = { ...editManga };
      if (editMangaCover) {
        d.cover = await compressImage(editMangaCover, { maxW: 520, maxH: 740, maxBytes: 420000 });
      }
      const r = await J("/api/manga/" + d.id, "PATCH", d);
      if (r.error) return say(r.error, true);
      setEditManga(null);
      setEditMangaCover(null);
      say("✅ تم تعديل المانجا");
      load();
    } catch (e) {
      say(e.message || "فشل الحفظ", true);
    }
  }

  async function addChapter() {
    if (!ch.mangaId || !(Number(ch.num) > 0)) {
      return say("اختر المانجا وأدخل رقم الفصل", true);
    }
    try {
      if (ch.mode === "pdf") {
        if (chPdfFile) {
          setProg(1);
          await uploadMangaPdfChunked({
            file: chPdfFile,
            mangaId: ch.mangaId,
            num: Number(ch.num),
            title: ch.title,
            onProgress: setProg,
          });
        } else if (ch.pdfUrl.trim()) {
          const r = await J("/api/manga/chapters", "POST", {
            mangaId: ch.mangaId,
            num: Number(ch.num),
            title: ch.title,
            pdfUrl: ch.pdfUrl.trim(),
          });
          if (r.error) return say(r.error, true);
        } else {
          return say("اختر ملف PDF أو ضع رابط PDF / Google Drive", true);
        }
      } else {
        const urlPages = String(ch.pages || "")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => /^https?:\/\//i.test(s) || s.startsWith("data:image/"));

        const filePages = [];
        for (let i = 0; i < chFiles.length; i++) {
          setProg(Math.round(((i + 1) / Math.max(1, chFiles.length)) * 90));
          const dataUrl = await compressImage(chFiles[i], { maxW: 960, maxH: 1500, maxBytes: 240000 });
          filePages.push(dataUrl);
        }
        const allPages = [...filePages, ...urlPages];
        if (!allPages.length) {
          setProg(0);
          return say("اختر صور الفصل من الجهاز أو الصق روابط الصور", true);
        }
        const r = await J("/api/manga/chapters", "POST", {
          mangaId: ch.mangaId,
          num: Number(ch.num),
          title: ch.title,
          pages: allPages,
        });
        if (r.error) {
          setProg(0);
          return say(r.error, true);
        }
      }

      setCh({ ...ch, num: "", title: "", pages: "", pdfUrl: "" });
      setChFiles([]);
      setChPdfFile(null);
      setProg(0);
      say("✅ تم نشر الفصل بنجاح!");
      load();
    } catch (e) {
      setProg(0);
      say(e.message || "تعذر نشر الفصل", true);
    }
  }

  async function addAlbum() {
    if (!alForm.title.trim()) return say("اكتب اسم الألبوم أولًا", true);
    try {
      let coverUrl = alForm.cover.trim();
      if (alCoverFile) {
        coverUrl = await compressImage(alCoverFile, { maxW: 600, maxH: 600, maxBytes: 380000, crop: true });
      }
      const r = await J("/api/albums", "POST", { ...alForm, cover: coverUrl });
      if (r.error) return say(r.error, true);
      setAlForm({ title: "", artist: "", description: "", cover: "" });
      setAlCoverFile(null);
      say("✅ تم إنشاء الألبوم بنجاح! تقدر دلوقتي تنزل جواه أغاني.");
      load();
    } catch (e) {
      say(e.message || "تعذر إنشاء الألبوم", true);
    }
  }

  async function saveEditAlbum() {
    try {
      const payload = { ...editAlbum };
      if (editAlbumCoverFile) {
        payload.cover = await compressImage(editAlbumCoverFile, { maxW: 600, maxH: 600, maxBytes: 380000, crop: true });
      }
      const r = await J("/api/albums", "PATCH", payload);
      if (r.error) return say(r.error, true);
      setEditAlbum(null);
      setEditAlbumCoverFile(null);
      say("✅ تم تعديل الألبوم");
      load();
    } catch (e) {
      say(e.message || "تعذر التعديل", true);
    }
  }

  async function addTrack() {
    if (!tr.title.trim()) return say("اكتب عنوان المقطع", true);
    if (!tr.file && !tr.url.trim()) return say("اختر ملف MP3 / فيديو بصوت أو ضع رابطًا مباشرًا", true);
    try {
      let coverUrl = tr.cover.trim();
      if (trCoverFile) {
        coverUrl = await compressImage(trCoverFile, { maxW: 600, maxH: 600, maxBytes: 380000, crop: true });
      }
      const selectedAlbum = tr.albumId ? albums.find((al) => al.id === tr.albumId) : null;
      const finalAlbum = tr.album.trim() || selectedAlbum?.title || "";
      const finalArtist = tr.artist.trim() || selectedAlbum?.artist || "";
      const finalCover = coverUrl || selectedAlbum?.cover || "";

      if (tr.file) {
        // 1) Try Cloudflare R2 first (unlimited size, fastest CDN)
        let uploadedUrl = "";
        try {
          uploadedUrl = await uploadMedia(tr.file, setProg, false, "music");
        } catch {
          uploadedUrl = "";
        }
        if (uploadedUrl) {
          const r = await J("/api/music", "POST", {
            title: tr.title,
            artist: finalArtist,
            album: finalAlbum,
            albumId: tr.albumId || null,
            cover: finalCover,
            lyrics: tr.lyrics,
            url: uploadedUrl,
            mimeType: tr.file.type || "",
            sizeBytes: tr.file.size,
          });
          if (r.error) return say(r.error, true);
        } else {
          // 2) Fallback: chunked upload to DB (up to 25 MB, streams smoothly with HTTP 206!)
          setProg(1);
          await uploadTrackChunked({
            file: tr.file,
            title: tr.title,
            artist: finalArtist,
            album: finalAlbum,
            albumId: tr.albumId || null,
            cover: finalCover,
            lyrics: tr.lyrics,
            onProgress: setProg,
          });
        }
      } else {
        const r = await J("/api/music", "POST", {
          title: tr.title,
          artist: finalArtist,
          album: finalAlbum,
          albumId: tr.albumId || null,
          cover: finalCover,
          lyrics: tr.lyrics,
          url: tr.url.trim(),
        });
        if (r.error) return say(r.error, true);
      }
      setTr({ ...tr, title: "", cover: "", lyrics: "", url: "", file: null });
      setTrCoverFile(null);
      setProg(0);
      say("✅ تمت إضافة المقطع والألبوم بنجاح!");
      load();
    } catch (e) {
      setProg(0);
      say(e.message || "فشل الرفع", true);
    }
  }

  async function saveEditTrack() {
    try {
      const payload = { ...editTrack };
      if (editTrackCoverFile) {
        payload.cover = await compressImage(editTrackCoverFile, { maxW: 600, maxH: 600, maxBytes: 380000, crop: true });
      }
      const r = await J("/api/music", "PATCH", payload);
      if (r.error) return say(r.error, true);
      setEditTrack(null);
      setEditTrackCoverFile(null);
      say("✅ تم تعديل المقطع وصورة الألبوم");
      load();
    } catch (e) {
      say(e.message || "تعذر حفظ التعديل", true);
    }
  }

  async function addNews() {
    if (!nwText.trim()) return say("اكتب نص الخبر", true);
    const r = await J("/api/news", "POST", { text: nwText });
    if (r.error) return say(r.error, true);
    setNwText("");
    say("✅ تم نشر الخبر وإرسال إشعار داخل التطبيق");
    load();
  }

  async function addEvent() {
    if (!ev.title.trim()) return say("اكتب عنوان الحدث أو المسابقة", true);
    try {
      const banner = evBanner ? await uploadMedia(evBanner, setProg, true) : "";
      const r = await J("/api/events", "POST", { ...ev, banner });
      if (r.error) return say(r.error, true);
      setEv({ title: "", description: "", prize: "", kind: "contest", link: "", startsAt: "", endsAt: "" });
      setEvBanner(null);
      setProg(0);
      const mr = r.mailResult;
      const mailNote = mr?.configured
        ? `وتم إرسال الإيميل إلى ${mr.emailed || 0} عضو`
        : "(تم الإشعار داخل التطبيق — أضف GMAIL_USER و GMAIL_APP_PASSWORD في Vercel لإرسال الإيميل للكل)";
      say(`✅ تم نشر الحدث/المسابقة! ${mailNote}`);
      load();
    } catch (e) {
      setProg(0);
      say(e.message || "فشل النشر", true);
    }
  }

  async function saveEditEvent(resendMail = false) {
    if (!editEv?.title?.trim()) return say("اكتب عنوان الحدث", true);
    try {
      const payload = { ...editEv, resendMail };
      if (editEvBanner) payload.banner = await uploadMedia(editEvBanner, setProg, true);
      const r = await J("/api/events", "PATCH", payload);
      if (r.error) return say(r.error, true);
      setEditEv(null);
      setEditEvBanner(null);
      setProg(0);
      say(resendMail ? "✅ تم حفظ التعديلات وإعادة إرسال الإشعار للأعضاء!" : "✅ تم حفظ تعديلات الحدث بنجاح!");
      load();
    } catch (e) {
      setProg(0);
      say(e.message || "تعذر حفظ التعديلات", true);
    }
  }

  async function saveDiscordCfg(forceEnable = null) {
    const validIds = users.length
      ? discordCfg.allowedUserIds.filter((id) => users.some((u) => u.id === id))
      : discordCfg.allowedUserIds;
    const nextCfg =
      forceEnable === null
        ? { ...discordCfg, allowedUserIds: validIds }
        : { ...discordCfg, allowedUserIds: validIds, enabled: forceEnable };
    if (forceEnable === null && !nextCfg.enabled && nextCfg.url.trim()) {
      nextCfg.enabled = true;
    }
    const r = await J("/api/settings/discord", "PUT", nextCfg);
    if (r.error) return say(r.error, true);
    setDiscordCfg(r);
    if (typeof window !== "undefined") {
      const showForMe = "visible" in r ? Boolean(r.visible) : Boolean(r.enabled && r.url && (r.visibility !== "selected" || r.allowedUserIds?.includes(me?.id)));
      window.dispatchEvent(
        new CustomEvent("scarf-discord-updated", {
          detail: showForMe && r.url ? { url: r.url, label: r.label || "ديسكورد التيم" } : null,
        })
      );
    }
    say(
      r.enabled && r.url
        ? r.visibility === "selected"
          ? `✅ تم الحفظ! الأيقونة ظاهرة الآن للـ ${r.allowedUserIds?.length || 0} عضو المحددين فقط.`
          : "✅ تم تفعيل وإظهار أيقونة ديسكورد التيم!"
        : "تم حفظ الإعدادات (الأيقونة مخفية الآن)."
    );
    load();
  }

  async function addAd() {
    try {
      const img = ad.file ? await uploadMedia(ad.file, setProg, true) : "";
      const r = await J("/api/ads", "POST", { title: ad.title, url: ad.url, slot: ad.slot, img });
      if (r.error) return say(r.error, true);
      setAd({ title: "", url: "", slot: "home", file: null });
      setProg(0);
      say("✅ تمت إضافة الإعلان");
      load();
    } catch (e) {
      say(e.message || "فشل الرفع", true);
    }
  }

  const del = async (u, t, extra = {}) => {
    const ok = await askConfirm({
      title: extra.title || "تأكيد الحذف",
      message: t,
      detail: extra.detail || "",
      icon: "🗑️",
      danger: true,
      doubleConfirm: Boolean(extra.doubleConfirm),
      secondTitle: extra.secondTitle,
      secondMessage: extra.secondMessage,
      secondConfirmText: extra.secondConfirmText,
    });
    if (!ok) return;
    const r = await J(u, "DELETE");
    if (r.error) return say(r.error, true);
    say("🗑 تم الحذف");
    load();
  };

  return (
    <>
      <div className="box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, borderColor: "var(--cyan)" }}>
        <div>
          <b style={{ fontSize: 18 }}>⚙ {isSuper ? "لوحة الإدارة الكاملة" : "لوحة الطاقم"}</b>
          <div className="hint">
            مرحبًا {me?.name} • رتبتك: <span className="tag gold">{me?.label}</span>
          </div>
        </div>
        <span className="hint">يمكنك تعديل أو إخفاء أو حذف أي محتوى رفعته في أي وقت.</span>
      </div>

      {/* Big Clear Icon Navigation Tiles */}
      <div className="row" style={{ gap: 8 }}>
        {tabs.map(([k, l]) => (
          <button key={k} className={"btn s " + (tab === k ? "c" : "g")} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>

      {msg && (
        <div className="box" style={{ borderColor: isErr ? "#ff5c7a" : "var(--cyan)", color: isErr ? "#ff9eb0" : "#9df5ff" }}>
          {msg}
        </div>
      )}
      {prog > 0 && prog < 100 && <div className="hint">جاري الرفع {prog}%</div>}

      {/* ANIME TAB */}
      {tab === "anime" && has("anime:create") && (
        <div className="box">
          <h3>➕ إضافة أنمي جديد</h3>
          <div className="row">
            <input placeholder="الاسم العربي" value={a.title} onChange={(x) => setA({ ...a, title: x.target.value })} />
            <input placeholder="الاسم الأصلي" value={a.orig} onChange={(x) => setA({ ...a, orig: x.target.value })} />
            <input placeholder="اسم السلسلة لربط الأجزاء (مثال: JoJo)" value={a.seriesGroup} onChange={(x) => setA({ ...a, seriesGroup: x.target.value })} />
            <input placeholder="السنة" size="5" value={a.year} onChange={(x) => setA({ ...a, year: x.target.value })} />
            <select value={a.type} onChange={(x) => setA({ ...a, type: x.target.value })}>
              <option value="series">مسلسل</option>
              <option value="movie">فيلم</option>
            </select>
            <select value={a.status} onChange={(x) => setA({ ...a, status: x.target.value })}>
              <option>مستمر</option>
              <option>مكتمل</option>
            </select>
          </div>
          <div className="row">
            <CategoryPicker value={a.category} onChange={(val) => setA({ ...a, category: val })} />
          </div>
          <div className="row">
            <input style={{ flex: 1, minWidth: 180 }} placeholder="القصة والوصف" value={a.description} onChange={(x) => setA({ ...a, description: x.target.value })} />
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط صورة الغلاف https://... (أو ارفع ملف)" value={a.coverUrl} onChange={(x) => setA({ ...a, coverUrl: x.target.value })} />
          </div>
          <div className="row">
            <label className="btn g s file-btn">
              {cover ? `🖼 ${cover.name}` : "🖼 رفع صورة غلاف"}
              <input type="file" accept="image/*" onChange={(x) => setCover(x.target.files?.[0] || null)} />
            </label>
            <ImagePreview file={cover} src={!cover ? a.coverUrl : ""} width={50} height={68} alt="غلاف الأنمي" onRemove={cover ? () => setCover(null) : null} />
            <button className="btn c" onClick={addAnime}>➕ إضافة الأنمي</button>
          </div>

          <hr style={{ borderColor: "var(--line)", margin: "16px 0" }} />
          <h4>الأنميات المضافة ({anime.length})</h4>
          {anime.map((x) => (
            <div className="row" key={x.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
              {x.cover ? <img src={x.cover} alt="" style={{ width: 42, height: 56, objectFit: "cover", borderRadius: 6 }} /> : <span>🧣</span>}
              <div style={{ flex: 1, minWidth: 160 }}>
                <b>{x.title}</b> {x.hidden && <span className="tag bad">مخفي</span>}
                <br />
                <span className="hint">{x.category} • {x.type === "movie" ? "فيلم" : "مسلسل"} • {x.episodes?.length || 0} حلقة{x.seriesGroup ? ` • 🔗 ${x.seriesGroup}` : ""}</span>
              </div>
              {has("anime:edit") && (
                <>
                  <button className="btn s g" onClick={() => setEditAnime({ id: x.id, title: x.title, orig: x.orig, seriesGroup: x.seriesGroup || "", description: x.description, year: x.year || "", category: x.category, type: x.type, status: x.status, cover: x.cover || "" })}>✏ تعديل</button>
                  <button className="btn s g" onClick={async () => { const r = await J("/api/anime/" + x.id, "PATCH", { hidden: !x.hidden }); if (r.error) return say(r.error, true); load(); }}>
                    {x.hidden ? "👁 إظهار" : "🙈 إخفاء"}
                  </button>
                </>
              )}
              {has("anime:delete") && (
                <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/anime/" + x.id, "حذف الأنمي وكل حلقاته؟")}>🗑 حذف</button>
              )}
            </div>
          ))}
          {!anime.length && <p className="hint">لا توجد أنميات بعد — أضف أول أنمي من الأعلى.</p>}

          {editAnime && (
            <div className="box" style={{ borderColor: "var(--cyan)" }}>
              <h4>✏ تعديل الأنمي</h4>
              <div className="row">
                <input placeholder="الاسم العربي" value={editAnime.title} onChange={(x) => setEditAnime({ ...editAnime, title: x.target.value })} />
                <input placeholder="الاسم الأصلي" value={editAnime.orig} onChange={(x) => setEditAnime({ ...editAnime, orig: x.target.value })} />
                <input placeholder="اسم السلسلة (مثال: JoJo)" value={editAnime.seriesGroup || ""} onChange={(x) => setEditAnime({ ...editAnime, seriesGroup: x.target.value })} />
                <input placeholder="السنة" size="5" value={editAnime.year} onChange={(x) => setEditAnime({ ...editAnime, year: x.target.value })} />
                <select value={editAnime.status} onChange={(x) => setEditAnime({ ...editAnime, status: x.target.value })}>
                  <option>مستمر</option>
                  <option>مكتمل</option>
                </select>
              </div>
              <div className="row">
                <CategoryPicker value={editAnime.category} onChange={(val) => setEditAnime({ ...editAnime, category: val })} />
              </div>
              <textarea style={{ width: "100%", margin: "6px 0" }} rows={2} placeholder="الوصف" value={editAnime.description} onChange={(x) => setEditAnime({ ...editAnime, description: x.target.value })} />
              <div className="row">
                <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط غلاف جديد https://..." value={editAnime.cover?.startsWith("data:") ? "" : editAnime.cover || ""} onChange={(x) => setEditAnime({ ...editAnime, cover: x.target.value })} />
                <label className="btn g s file-btn">
                  {editAnimeCover ? `🖼 ${editAnimeCover.name}` : "🖼 غلاف جديد"}
                  <input type="file" accept="image/*" onChange={(x) => setEditAnimeCover(x.target.files?.[0] || null)} />
                </label>
                <ImagePreview file={editAnimeCover} src={!editAnimeCover ? editAnime.cover : ""} width={48} height={66} alt="معاينة غلاف الأنمي" onRemove={editAnimeCover ? () => setEditAnimeCover(null) : null} />
                <button className="btn c s" onClick={saveEditAnime}>حفظ</button>
                <button className="btn g s" onClick={() => { setEditAnime(null); setEditAnimeCover(null); }}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* EPISODES TAB */}
      {tab === "ep" && has("episodes:upload") && <EpisodeManager anime={anime} reload={load} />}

      {/* MANGA TAB */}
      {tab === "manga" && has("manga:manage") && (
        <div className="box">
          <h3>📚 إدارة المانجا</h3>
          <div className="row">
            <input placeholder="اسم المانجا" value={mg.title} onChange={(x) => setMg({ ...mg, title: x.target.value })} />
            <input placeholder="الاسم الأصلي" value={mg.orig} onChange={(x) => setMg({ ...mg, orig: x.target.value })} />
            <select value={mg.status} onChange={(x) => setMg({ ...mg, status: x.target.value })}>
              <option>مستمر</option>
              <option>مكتمل</option>
            </select>
          </div>
          <div className="row">
            <CategoryPicker value={mg.category} onChange={(val) => setMg({ ...mg, category: val })} />
          </div>
          <div className="row">
            <input style={{ flex: 1, minWidth: 180 }} placeholder="القصة والوصف" value={mg.description} onChange={(x) => setMg({ ...mg, description: x.target.value })} />
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط صورة الغلاف https://... (أو ارفع ملف)" value={mg.coverUrl || ""} onChange={(x) => setMg({ ...mg, coverUrl: x.target.value })} />
          </div>
          <div className="row">
            <label className="btn g s file-btn">
              {mgCover ? `🖼 ${mgCover.name}` : "🖼 رفع غلاف المانجا"}
              <input type="file" accept="image/*" onChange={(x) => setMgCover(x.target.files?.[0] || null)} />
            </label>
            <ImagePreview file={mgCover} src={!mgCover ? mg.coverUrl : ""} width={50} height={68} alt="غلاف المانجا" onRemove={mgCover ? () => setMgCover(null) : null} />
            <button className="btn c" onClick={addManga}>➕ إضافة مانجا</button>
          </div>

          <hr style={{ borderColor: "var(--line)", margin: "16px 0" }} />
          <h4>إضافة فصل مانجا (صور منفصلة أو PDF)</h4>
          <div className="row">
            <select value={ch.mangaId} onChange={(x) => setCh({ ...ch, mangaId: x.target.value })}>
              <option value="">اختر المانجا…</option>
              {manga.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
            <input placeholder="رقم الفصل" type="number" style={{ width: 110 }} value={ch.num} onChange={(x) => setCh({ ...ch, num: x.target.value })} />
            <input placeholder="عنوان الفصل (اختياري)" value={ch.title} onChange={(x) => setCh({ ...ch, title: x.target.value })} />
          </div>
          <div className="row">
            <button
              type="button"
              className={"btn s " + (ch.mode !== "pdf" ? "p" : "g")}
              onClick={() => setCh({ ...ch, mode: "images" })}
            >
              🖼 صور منفصلة
            </button>
            <button
              type="button"
              className={"btn s " + (ch.mode === "pdf" ? "p" : "g")}
              onClick={() => setCh({ ...ch, mode: "pdf" })}
            >
              📄 ملف PDF
            </button>
          </div>

          {ch.mode === "pdf" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "8px 0" }}>
              <div className="row" style={{ margin: 0 }}>
                <input
                  dir="ltr"
                  style={{ flex: 1, minWidth: 200, textAlign: "left" }}
                  placeholder="رابط ملف PDF أو Google Drive https://..."
                  value={ch.pdfUrl || ""}
                  onChange={(x) => setCh({ ...ch, pdfUrl: x.target.value })}
                />
                <label className="btn g s file-btn">
                  {chPdfFile ? `📄 ${chPdfFile.name} (${(chPdfFile.size / 1024 / 1024).toFixed(1)}MB)` : "📂 رفع ملف PDF (حتى 25MB)"}
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(x) => setChPdfFile(x.target.files?.[0] || null)}
                  />
                </label>
                {chPdfFile && (
                  <button type="button" className="btn g s" onClick={() => setChPdfFile(null)}>إزالة</button>
                )}
              </div>
              <span className="hint" style={{ fontSize: 12 }}>
                تقدر ترفع ملف PDF مباشرة من جهازك (حتى 25MB) أو تحط رابط مباشر / رابط Google Drive.
              </span>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "8px 0" }}>
              <div className="row" style={{ margin: 0 }}>
                <label className="btn g s file-btn">
                  {chFiles.length ? `🖼 ${chFiles.length} صورة مختارة (إضافة المزيد)` : "📂 رفع صور الفصل من الجهاز (متعدد)"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(x) => {
                      const picked = Array.from(x.target.files || []);
                      if (picked.length) setChFiles((cur) => [...cur, ...picked]);
                      x.target.value = "";
                    }}
                  />
                </label>
                {chFiles.length > 0 && (
                  <button type="button" className="btn g s" onClick={() => setChFiles([])}>مسح الكل</button>
                )}
              </div>
              {chFiles.length > 0 && (
                <div className="row" style={{ margin: 0, gap: 10 }}>
                  {chFiles.map((file, idx) => (
                    <ImagePreview
                      key={`${file.name}-${idx}-${file.size}`}
                      file={file}
                      width={58}
                      height={78}
                      badge={String(idx + 1)}
                      alt={`صفحة ${idx + 1}`}
                      onRemove={() => setChFiles((cur) => cur.filter((_, i) => i !== idx))}
                    />
                  ))}
                </div>
              )}
              <textarea
                style={{ width: "100%" }}
                rows={3}
                placeholder="أو الصق روابط صور الصفحات (رابط في كل سطر: https://...)"
                value={ch.pages}
                onChange={(x) => setCh({ ...ch, pages: x.target.value })}
              />
            </div>
          )}

          <button className="btn c s" onClick={addChapter}>🚀 نشر الفصل</button>

          <hr style={{ borderColor: "var(--line)", margin: "16px 0" }} />
          {manga.map((m) => (
            <div key={m.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
              <div className="row">
                {m.cover ? <ImagePreview src={m.cover} width={44} height={60} alt={m.title} /> : <span>📚</span>}
                <div style={{ flex: 1, minWidth: 140 }}>
                  <b>{m.title}</b> {m.hidden && <span className="tag bad">مخفي</span>}
                  <br />
                  <span className="hint">{m.category} • {m.chapters?.length || 0} فصل</span>
                </div>
                <button className="btn s g" onClick={() => { setEditMangaCover(null); setEditManga({ id: m.id, title: m.title, orig: m.orig, description: m.description, category: m.category, status: m.status, cover: m.cover || "" }); }}>✏ تعديل</button>
                <button className="btn s g" onClick={async () => { await J("/api/manga/" + m.id, "PATCH", { hidden: !m.hidden }); load(); }}>
                  {m.hidden ? "👁 إظهار" : "🙈 إخفاء"}
                </button>
                {has("manga:delete") && (
                  <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/manga/" + m.id, "حذف المانجا وكل فصولها؟")}>🗑 حذف</button>
                )}
              </div>
              {m.chapters?.length > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  {m.chapters.map((c) => (
                    <span key={c.id} className="chip">
                      {c.hasChunks || c.pdfUrl ? "📄" : "🖼"} فصل {c.num}
                      {has("manga:delete") && (
                        <button style={{ background: "none", border: 0, cursor: "pointer", color: "#ff8da1" }} onClick={() => del("/api/manga/chapters?id=" + c.id, "حذف الفصل؟")}>×</button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          {editManga && (
            <div className="box" style={{ borderColor: "var(--cyan)" }}>
              <h4>✏ تعديل المانجا</h4>
              <div className="row">
                <input value={editManga.title} onChange={(x) => setEditManga({ ...editManga, title: x.target.value })} />
                <input value={editManga.orig} onChange={(x) => setEditManga({ ...editManga, orig: x.target.value })} />
                <select value={editManga.status} onChange={(x) => setEditManga({ ...editManga, status: x.target.value })}>
                  <option>مستمر</option>
                  <option>مكتمل</option>
                </select>
              </div>
              <div className="row">
                <CategoryPicker value={editManga.category} onChange={(val) => setEditManga({ ...editManga, category: val })} />
              </div>
              <textarea style={{ width: "100%", margin: "6px 0" }} rows={2} value={editManga.description} onChange={(x) => setEditManga({ ...editManga, description: x.target.value })} />
              <div className="row">
                <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط غلاف جديد https://..." value={editManga.cover?.startsWith("data:") ? "" : editManga.cover || ""} onChange={(x) => setEditManga({ ...editManga, cover: x.target.value })} />
                <label className="btn g s file-btn">
                  {editMangaCover ? `🖼 ${editMangaCover.name}` : "🖼 غلاف جديد"}
                  <input type="file" accept="image/*" onChange={(x) => setEditMangaCover(x.target.files?.[0] || null)} />
                </label>
                <ImagePreview file={editMangaCover} src={!editMangaCover ? editManga.cover : ""} width={48} height={66} alt="غلاف المانجا" onRemove={editMangaCover ? () => setEditMangaCover(null) : null} />
                <button className="btn c s" onClick={saveEditManga}>حفظ</button>
                <button className="btn g s" onClick={() => { setEditManga(null); setEditMangaCover(null); }}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MUSIC TAB */}
      {tab === "music" && has("music:manage") && (
        <div className="box">
          <h3>💿 إنشاء وإدارة الألبومات</h3>
          <p className="hint" style={{ margin: "0 0 8px" }}>
            اعمل ألبوم بغلافه الأول، وبعدها نزّل جواه كل الأغاني — وأي أغنية تضيفها جوه الألبوم هتاخد صورته واسمه تلقائيًا وتظهر في صفحة الألبوم <code>/music/album/...</code>!
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, marginBottom: 8 }}>
            <input placeholder="اسم الألبوم" value={alForm.title} onChange={(x) => setAlForm({ ...alForm, title: x.target.value })} />
            <input placeholder="الفنان / الأنمي" value={alForm.artist} onChange={(x) => setAlForm({ ...alForm, artist: x.target.value })} />
            <input placeholder="وصف قصير (اختياري)" value={alForm.description} onChange={(x) => setAlForm({ ...alForm, description: x.target.value })} />
          </div>
          <div className="row">
            <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط غلاف الألبوم https://..." value={alForm.cover} onChange={(x) => setAlForm({ ...alForm, cover: x.target.value })} />
            <label className="btn g s file-btn">
              {alCoverFile ? `🖼 ${alCoverFile.name}` : "🖼 رفع غلاف الألبوم"}
              <input type="file" accept="image/*" onChange={(x) => setAlCoverFile(x.target.files?.[0] || null)} />
            </label>
            <ImagePreview file={alCoverFile} src={!alCoverFile ? alForm.cover : ""} width={50} height={50} alt="غلاف الألبوم" onRemove={alCoverFile ? () => setAlCoverFile(null) : null} />
            <button className="btn p" onClick={addAlbum}>💿 إنشاء الألبوم</button>
          </div>
          {albums.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
              {albums.map((al) => (
                <div key={al.id} className="row" style={{ margin: 0, padding: "6px 8px", borderRadius: 10, border: "1px solid var(--line)", background: "#090924" }}>
                  {al.cover ? <img src={al.cover} alt="" style={{ width: 42, height: 42, objectFit: "cover", borderRadius: 8 }} /> : <span>💿</span>}
                  <div style={{ flex: 1, minWidth: 140 }}>
                    <b>{al.title}</b> {al.hidden && <span className="tag bad">مخفي</span>}
                    <div className="hint" style={{ fontSize: 12 }}>{al.artist || "—"} • {al.trackCount || 0} أغنية</div>
                  </div>
                  <button className="btn s c" onClick={() => setTr({ ...tr, albumId: al.id, album: al.title, artist: al.artist || tr.artist })}>+ أغنية جواه</button>
                  <button className="btn s g" onClick={() => { setEditAlbumCoverFile(null); setEditAlbum({ id: al.id, title: al.title, artist: al.artist || "", description: al.description || "", cover: al.cover || "" }); }}>✏</button>
                  <button className="btn s g" onClick={async () => { await J("/api/albums", "PATCH", { id: al.id, hidden: !al.hidden }); load(); }}>{al.hidden ? "👁" : "🙈"}</button>
                  <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/albums?id=" + al.id, "حذف الألبوم؟ (الأغاني لن تُحذف)")}>🗑</button>
                </div>
              ))}
            </div>
          )}
          {editAlbum && (
            <div className="box" style={{ borderColor: "var(--pink)", marginTop: 10 }}>
              <h4>✏ تعديل الألبوم</h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, marginBottom: 8 }}>
                <input value={editAlbum.title} onChange={(x) => setEditAlbum({ ...editAlbum, title: x.target.value })} placeholder="اسم الألبوم" />
                <input value={editAlbum.artist} onChange={(x) => setEditAlbum({ ...editAlbum, artist: x.target.value })} placeholder="الفنان" />
                <input value={editAlbum.description} onChange={(x) => setEditAlbum({ ...editAlbum, description: x.target.value })} placeholder="الوصف" />
              </div>
              <div className="row">
                <input dir="ltr" style={{ flex: 1, textAlign: "left" }} value={editAlbum.cover?.startsWith("data:") ? "" : editAlbum.cover || ""} placeholder="رابط غلاف جديد" onChange={(x) => setEditAlbum({ ...editAlbum, cover: x.target.value })} />
                <label className="btn g s file-btn">
                  {editAlbumCoverFile ? `🖼 ${editAlbumCoverFile.name}` : "🖼 غلاف جديد"}
                  <input type="file" accept="image/*" onChange={(x) => setEditAlbumCoverFile(x.target.files?.[0] || null)} />
                </label>
                <ImagePreview file={editAlbumCoverFile} src={!editAlbumCoverFile ? editAlbum.cover : ""} width={48} height={48} alt="غلاف الألبوم" onRemove={editAlbumCoverFile ? () => setEditAlbumCoverFile(null) : null} />
                <button className="btn c s" onClick={saveEditAlbum}>💾 حفظ</button>
                <button className="btn g s" onClick={() => { setEditAlbum(null); setEditAlbumCoverFile(null); }}>إلغاء</button>
              </div>
            </div>
          )}

          <hr style={{ borderColor: "var(--line)", margin: "18px 0" }} />
          <h3>🎵 إضافة أغنية / مقطع صوتي (MP3 أو فيديو بصوت حتى 25MB)</h3>
          <p className="hint" style={{ margin: "0 0 10px" }}>
            اختر ألبوم من القائمة (أو سيبها فاضية لأغنية مفردة)، وارفع <b>MP3 / WAV / OGG / M4A / FLAC</b> أو <b>فيديو بصوت</b> حتى <b>25MB</b>!
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, marginBottom: 8 }}>
            <input placeholder="عنوان الأغنية / المقطع" value={tr.title} onChange={(x) => setTr({ ...tr, title: x.target.value })} />
            <input placeholder="الفنان / الأنمي" value={tr.artist} onChange={(x) => setTr({ ...tr, artist: x.target.value })} />
            <select
              value={tr.albumId}
              onChange={(x) => {
                const aid = x.target.value;
                const found = albums.find((al) => al.id === aid);
                setTr({ ...tr, albumId: aid, album: found?.title || "", artist: tr.artist || found?.artist || "" });
              }}
            >
              <option value="">بدون ألبوم (مفردة)</option>
              {albums.map((al) => <option key={al.id} value={al.id}>💿 {al.title}</option>)}
            </select>
          </div>
          <div className="row">
            <input dir="ltr" style={{ flex: 1, minWidth: 200, textAlign: "left" }} placeholder="رابط صورة خاصة https://... (اختياري — لو فاضية تاخد غلاف الألبوم)" value={tr.cover} onChange={(x) => setTr({ ...tr, cover: x.target.value })} />
            <label className="btn g s file-btn">
              {trCoverFile ? `🖼 ${trCoverFile.name}` : "🖼 صورة خاصة"}
              <input type="file" accept="image/*" onChange={(x) => setTrCoverFile(x.target.files?.[0] || null)} />
            </label>
            <ImagePreview file={trCoverFile} src={!trCoverFile ? tr.cover : ""} width={48} height={48} alt="غلاف الأغنية" onRemove={trCoverFile ? () => setTrCoverFile(null) : null} />
          </div>
          <textarea
            style={{ width: "100%", marginBottom: 8 }}
            rows={4}
            placeholder="📜 كلمات الأغنية (اختياري — تظهر في صفحة الأغنية)"
            value={tr.lyrics}
            onChange={(x) => setTr({ ...tr, lyrics: x.target.value })}
          />
          <div className="row">
            <input dir="ltr" style={{ flex: 1, minWidth: 200, textAlign: "left" }} placeholder="رابط صوت/فيديو https://... (أو Drive / Dropbox)" value={tr.url} onChange={(x) => setTr({ ...tr, url: x.target.value })} />
            <label className="btn g s file-btn">
              {tr.file ? `📎 ${tr.file.name} (${(tr.file.size / 1024 / 1024).toFixed(1)}MB)` : "📂 اختر MP3 أو فيديو بصوت"}
              <input
                type="file"
                accept="audio/*,video/mp4,video/webm,video/quicktime,.mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.webm,.mov"
                onChange={(x) => setTr({ ...tr, file: x.target.files?.[0] || null })}
              />
            </label>
            {tr.file && <button type="button" className="btn g s" onClick={() => setTr({ ...tr, file: null })}>إزالة</button>}
            <button className="btn c" onClick={addTrack}>➕ إضافة مقطع</button>
          </div>
          {prog > 0 && prog < 100 && (
            <div style={{ background: "#090924", borderRadius: 8, overflow: "hidden", height: 12, margin: "8px 0" }}>
              <div style={{ width: prog + "%", height: "100%", background: "linear-gradient(90deg,var(--cyan),var(--pink))", transition: "width .2s" }} />
            </div>
          )}

          <hr style={{ borderColor: "var(--line)", margin: "14px 0" }} />
          {tracks.map((t) => (
            <div className="row" key={t.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
              {t.cover ? (
                <img src={t.cover} alt="" style={{ width: 42, height: 42, objectFit: "cover", borderRadius: 8, border: "1px solid var(--line)" }} />
              ) : (
                <span style={{ width: 42, height: 42, borderRadius: 8, background: "#090924", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                  {t.isVideo || isVidTrack(t.url) ? "🎬" : "♪"}
                </span>
              )}
              <div style={{ flex: 1, minWidth: 160 }}>
                <b>{t.title}</b> {t.hidden && <span className="tag bad">مخفي</span>}
                <div className="hint" style={{ fontSize: 12 }}>
                  {t.artist || "Scarf Studio"}
                  {t.album ? ` • 💿 ${t.album}` : ""}
                  {t.sizeBytes > 0 ? ` • ${(t.sizeBytes / 1024 / 1024).toFixed(1)}MB` : ""}
                </div>
              </div>
              <button
                className="btn s g"
                onClick={() => {
                  setEditTrackCoverFile(null);
                  setEditTrack({ id: t.id, title: t.title, artist: t.artist || "", album: t.album || "", albumId: t.albumId || "", cover: t.cover || "", lyrics: t.lyrics || "", url: t.url || "" });
                }}
              >
                ✏ تعديل
              </button>
              <button className="btn s g" onClick={async () => { await J("/api/music", "PATCH", { id: t.id, hidden: !t.hidden }); load(); }}>
                {t.hidden ? "👁 إظهار" : "🙈 إخفاء"}
              </button>
              <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/music?id=" + t.id, "حذف المقطع؟")}>🗑 حذف</button>
            </div>
          ))}
          {!tracks.length && <p className="hint">لا توجد مقاطع بعد.</p>}

          {editTrack && (
            <div className="box" style={{ borderColor: "var(--cyan)" }}>
              <h4>✏ تعديل المقطع والألبوم</h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, marginBottom: 8 }}>
                <input placeholder="العنوان" value={editTrack.title} onChange={(x) => setEditTrack({ ...editTrack, title: x.target.value })} />
                <input placeholder="الفنان / الأنمي" value={editTrack.artist} onChange={(x) => setEditTrack({ ...editTrack, artist: x.target.value })} />
                <select
                  value={editTrack.albumId || ""}
                  onChange={(x) => {
                    const aid = x.target.value;
                    const found = albums.find((al) => al.id === aid);
                    setEditTrack({ ...editTrack, albumId: aid, album: found?.title || "" });
                  }}
                >
                  <option value="">بدون ألبوم</option>
                  {albums.map((al) => <option key={al.id} value={al.id}>💿 {al.title}</option>)}
                </select>
              </div>
              <div className="row">
                <input dir="ltr" style={{ flex: 1, textAlign: "left" }} placeholder="رابط صورة الألبوم https://..." value={editTrack.cover.startsWith("data:") ? "" : editTrack.cover} onChange={(x) => setEditTrack({ ...editTrack, cover: x.target.value })} />
                <label className="btn g s file-btn">
                  {editTrackCoverFile ? `🖼 ${editTrackCoverFile.name}` : "🖼 صورة جديدة"}
                  <input type="file" accept="image/*" onChange={(x) => setEditTrackCoverFile(x.target.files?.[0] || null)} />
                </label>
                <ImagePreview file={editTrackCoverFile} src={!editTrackCoverFile ? editTrack.cover : ""} width={48} height={48} alt="غلاف الأغنية" onRemove={editTrackCoverFile ? () => setEditTrackCoverFile(null) : null} />
                {editTrack.cover && <button type="button" className="btn g s" onClick={() => { setEditTrackCoverFile(null); setEditTrack({ ...editTrack, cover: "" }); }}>حذف الصورة</button>}
              </div>
              <textarea
                style={{ width: "100%", margin: "6px 0" }}
                rows={5}
                placeholder="📜 كلمات الأغنية (اختياري)"
                value={editTrack.lyrics || ""}
                onChange={(x) => setEditTrack({ ...editTrack, lyrics: x.target.value })}
              />
              <div className="row">
                <input
                  dir="ltr"
                  style={{ flex: 1, textAlign: "left" }}
                  value={editTrack.url.startsWith("data:") || editTrack.url.startsWith("/api/music/stream/") ? "" : editTrack.url}
                  placeholder={editTrack.url.startsWith("/api/music/stream/") ? "(ملف صوتي مرفوع مباشرة — اتركه فارغًا للإبقاء عليه)" : "https://..."}
                  onChange={(x) => setEditTrack({ ...editTrack, url: x.target.value })}
                />
                <button className="btn c s" onClick={saveEditTrack}>💾 حفظ</button>
                <button className="btn g s" onClick={() => { setEditTrack(null); setEditTrackCoverFile(null); }}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* NEWS TAB */}
      {tab === "news" && has("news:manage") && (
        <div className="box">
          <h3>📣 إدارة الأخبار</h3>
          <div className="row">
            <input style={{ flex: 1 }} placeholder="اكتب خبرًا جديدًا للأعضاء…" value={nwText} onChange={(e) => setNwText(e.target.value)} />
            <button className="btn c" onClick={addNews}>نشر الخبر</button>
          </div>
          {news.map((n) => (
            <div className="row" key={n.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                {n.text} {n.hidden && <span className="tag bad">مخفي</span>}
              </div>
              <button className="btn s g" onClick={() => setEditNews({ id: n.id, text: n.text })}>✏ تعديل</button>
              <button className="btn s g" onClick={async () => { await J("/api/news", "PATCH", { id: n.id, hidden: !n.hidden }); load(); }}>
                {n.hidden ? "👁 إظهار" : "🙈 إخفاء"}
              </button>
              <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/news?id=" + n.id, "حذف الخبر؟")}>🗑 حذف</button>
            </div>
          ))}
          {editNews && (
            <div className="box" style={{ borderColor: "var(--cyan)" }}>
              <h4>✏ تعديل الخبر</h4>
              <textarea style={{ width: "100%", margin: "6px 0" }} rows={3} value={editNews.text} onChange={(e) => setEditNews({ ...editNews, text: e.target.value })} />
              <div className="row">
                <button className="btn c s" onClick={async () => { await J("/api/news", "PATCH", editNews); setEditNews(null); load(); }}>حفظ</button>
                <button className="btn g s" onClick={() => setEditNews(null)}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* EVENTS & CONTESTS TAB */}
      {tab === "events" && isSuper && (
        <div className="box">
          <h3>🏆 إنشاء حدث / مسابقة (يرسل إشعار + إيميل لجميع الأعضاء)</h3>
          <div className="row">
            <select value={ev.kind} onChange={(e) => setEv({ ...ev, kind: e.target.value })}>
              <option value="contest">🏆 مسابقة كبرى</option>
              <option value="event">🎉 حدث / إيفنت</option>
            </select>
            <input style={{ flex: 1, minWidth: 180 }} placeholder="عنوان الحدث أو المسابقة" value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} />
            <input placeholder="🎁 الجائزة (اختياري)" value={ev.prize} onChange={(e) => setEv({ ...ev, prize: e.target.value })} />
          </div>
          <textarea style={{ width: "100%", margin: "6px 0" }} rows={3} placeholder="التفاصيل والقواعد…" value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} />
          <div className="row">
            <input style={{ flex: 1, minWidth: 180 }} placeholder="رابط المشاركة https://... (اختياري)" value={ev.link} onChange={(e) => setEv({ ...ev, link: e.target.value })} />
            <label className="hint">يبدأ <input type="date" value={ev.startsAt} onChange={(e) => setEv({ ...ev, startsAt: e.target.value })} /></label>
            <label className="hint">ينتهي <input type="date" value={ev.endsAt} onChange={(e) => setEv({ ...ev, endsAt: e.target.value })} /></label>
          </div>
          <div className="row">
            <label className="hint">صورة بانر (اختياري) <input type="file" accept="image/*" onChange={(e) => setEvBanner(e.target.files[0])} /></label>
            <ImagePreview file={evBanner} width={64} height={42} alt="بانر الحدث" onRemove={evBanner ? () => setEvBanner(null) : null} />
            <button className="btn c" onClick={addEvent}>🚀 نشر وإرسال إيميل لجميع الأعضاء</button>
          </div>

          <hr style={{ borderColor: "var(--line)", margin: "16px 0" }} />
          <h4>الأحداث والمسابقات ({events.length})</h4>
          {events.map((x) => (
            <div className="row" key={x.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
              <span className={"tag" + (x.kind === "contest" ? " gold" : " ok")}>{x.kind === "contest" ? "مسابقة" : "حدث"}</span>
              <div style={{ flex: 1, minWidth: 180 }}>
                <b>{x.title}</b> {x.hidden && <span className="tag bad">مخفي</span>}
                {x.prize && <span className="hint"> • 🎁 {x.prize}</span>}
                {(x.startsAt || x.endsAt) && (
                  <div className="hint" style={{ fontSize: 12 }}>
                    📅 {x.startsAt ? dateInputVal(x.startsAt) : "—"} ← {x.endsAt ? dateInputVal(x.endsAt) : "—"}
                  </div>
                )}
              </div>
              <button
                className="btn s g"
                onClick={() => {
                  setEditEvBanner(null);
                  setEditEv({
                    id: x.id,
                    title: x.title,
                    description: x.description || "",
                    prize: x.prize || "",
                    kind: x.kind || "event",
                    link: x.link || "",
                    banner: x.banner || "",
                    startsAt: dateInputVal(x.startsAt),
                    endsAt: dateInputVal(x.endsAt),
                  });
                }}
              >
                ✏ تعديل
              </button>
              <button className="btn s g" onClick={async () => { const r = await J("/api/events", "PATCH", { id: x.id, hidden: !x.hidden }); if (r.error) return say(r.error, true); load(); }}>
                {x.hidden ? "👁 إظهار" : "🙈 إخفاء"}
              </button>
              <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/events?id=" + x.id, "حذف الحدث نهائيًا؟")}>🗑 حذف</button>
            </div>
          ))}
          {!events.length && <p className="hint">لا توجد أحداث أو مسابقات بعد.</p>}

          {editEv && (
            <div className="box" style={{ borderColor: "var(--cyan)" }}>
              <h4>✏ تعديل الحدث / المسابقة</h4>
              <div className="row">
                <select value={editEv.kind} onChange={(e) => setEditEv({ ...editEv, kind: e.target.value })}>
                  <option value="contest">🏆 مسابقة</option>
                  <option value="event">🎉 حدث</option>
                </select>
                <input style={{ flex: 1, minWidth: 180 }} value={editEv.title} onChange={(e) => setEditEv({ ...editEv, title: e.target.value })} />
                <input value={editEv.prize} placeholder="🎁 الجائزة" onChange={(e) => setEditEv({ ...editEv, prize: e.target.value })} />
              </div>
              <textarea style={{ width: "100%", margin: "6px 0" }} rows={3} placeholder="التفاصيل والقواعد…" value={editEv.description} onChange={(e) => setEditEv({ ...editEv, description: e.target.value })} />
              <div className="row">
                <input dir="ltr" style={{ flex: 1, minWidth: 180, textAlign: "left" }} placeholder="رابط المشاركة https://..." value={editEv.link} onChange={(e) => setEditEv({ ...editEv, link: e.target.value })} />
                <label className="hint">يبدأ <input type="date" value={editEv.startsAt} onChange={(e) => setEditEv({ ...editEv, startsAt: e.target.value })} /></label>
                <label className="hint">ينتهي <input type="date" value={editEv.endsAt} onChange={(e) => setEditEv({ ...editEv, endsAt: e.target.value })} /></label>
              </div>
              <div className="row">
                <label className="hint">بانر جديد (اختياري) <input type="file" accept="image/*" onChange={(e) => setEditEvBanner(e.target.files?.[0] || null)} /></label>
                <ImagePreview file={editEvBanner} src={!editEvBanner ? editEv.banner : ""} width={64} height={42} alt="بانر الحدث" onRemove={editEvBanner ? () => setEditEvBanner(null) : null} />
                {editEv.banner && <button type="button" className="btn g s" onClick={() => { setEditEvBanner(null); setEditEv({ ...editEv, banner: "" }); }}>حذف البانر</button>}
              </div>
              <div className="row">
                <button className="btn c s" onClick={() => saveEditEvent(false)}>💾 حفظ التعديلات</button>
                <button className="btn p s" onClick={() => saveEditEvent(true)}>🚀 حفظ وإعادة إرسال إشعار/إيميل</button>
                <button className="btn g s" onClick={() => { setEditEv(null); setEditEvBanner(null); }}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ADS TAB */}
      {tab === "ads" && has("ads:manage") && (
        <div className="box">
          <h3>💰 الإعلانات</h3>
          <div className="row">
            <input placeholder="نص الإعلان" value={ad.title} onChange={(x) => setAd({ ...ad, title: x.target.value })} />
            <input style={{ flex: 1 }} placeholder="رابط المعلن https://…" value={ad.url} onChange={(x) => setAd({ ...ad, url: x.target.value })} />
            <select value={ad.slot} onChange={(x) => setAd({ ...ad, slot: x.target.value })}>
              <option value="home">الرئيسية والأنمي</option>
              <option value="player">قبل المشاهدة (5 ثوانٍ)</option>
            </select>
            <input type="file" accept="image/*" onChange={(x) => setAd({ ...ad, file: x.target.files[0] })} />
            <ImagePreview file={ad.file} width={64} height={42} alt="صورة الإعلان" onRemove={ad.file ? () => setAd({ ...ad, file: null }) : null} />
            <button className="btn c" onClick={addAd}>إضافة</button>
          </div>
          {ads.map((x) => (
            <div className="row" key={x.id} style={{ borderBottom: "1px solid var(--line)", padding: "6px 0" }}>
              <b>{x.title}</b>
              <span className="tag">{x.slot}</span>
              <span className="hint">مشاهدات {x.views} • نقرات {x.clicks} {x.active ? "" : "• مخفي"}</span>
              <button className="btn s g" onClick={() => setEditAd({ id: x.id, title: x.title, url: x.url, slot: x.slot })}>✏ تعديل</button>
              <button className="btn s g" onClick={async () => { await J("/api/ads", "PATCH", { id: x.id, active: !x.active }); load(); }}>
                {x.active ? "🙈 إخفاء" : "👁 إظهار"}
              </button>
              <button className="btn s g" style={{ color: "#ff8da1" }} onClick={() => del("/api/ads?id=" + x.id, "حذف الإعلان؟")}>🗑 حذف</button>
            </div>
          ))}
          {editAd && (
            <div className="box" style={{ borderColor: "var(--cyan)" }}>
              <h4>✏ تعديل الإعلان</h4>
              <div className="row">
                <input value={editAd.title} onChange={(x) => setEditAd({ ...editAd, title: x.target.value })} />
                <input style={{ flex: 1 }} value={editAd.url} onChange={(x) => setEditAd({ ...editAd, url: x.target.value })} />
                <select value={editAd.slot} onChange={(x) => setEditAd({ ...editAd, slot: x.target.value })}>
                  <option value="home">الرئيسية والأنمي</option>
                  <option value="player">قبل المشاهدة (5 ثوانٍ)</option>
                </select>
                <button className="btn c s" onClick={async () => { await J("/api/ads", "PATCH", editAd); setEditAd(null); load(); }}>حفظ</button>
                <button className="btn g s" onClick={() => setEditAd(null)}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DISCORD TEAM ICON TAB */}
      {tab === "discord" && isSuper && (
        <div className="box">
          <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
            <h3 style={{ margin: 0 }}>💬 أيقونة ديسكورد التيم والتحكم في الظهور</h3>
            <span className={"tag" + (discordCfg.enabled && discordCfg.url ? " ok" : " bad")}>
              {discordCfg.enabled && discordCfg.url ? "🟢 ظاهرة الآن" : "🔴 مخفية الآن"}
            </span>
          </div>
          <p className="hint" style={{ margin: "6px 0 10px" }}>
            تظهر الأيقونة في الشريط العلوي والقائمة الجانبية <b>فقط للأعضاء اللي تحددهم</b>، ومحدش غيرهم يقدر يشوف الرابط نهائيًا.
          </p>
          <label className="row" style={{ cursor: "pointer", margin: "8px 0" }}>
            <input type="checkbox" checked={!!discordCfg.enabled} onChange={(e) => setDiscordCfg({ ...discordCfg, enabled: e.target.checked })} />
            <b>تفعيل وإظهار أيقونة ديسكورد التيم</b>
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="hint">رابط قناة أو دعوة الديسكورد</span>
              <input
                dir="ltr"
                style={{ textAlign: "left" }}
                placeholder="https://discord.com/channels/... أو https://discord.gg/..."
                value={discordCfg.url}
                onChange={(e) => setDiscordCfg({ ...discordCfg, url: e.target.value, enabled: e.target.value.trim() ? true : discordCfg.enabled })}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="hint">اسم الأيقونة</span>
              <input
                placeholder="ديسكورد التيم"
                value={discordCfg.label}
                onChange={(e) => setDiscordCfg({ ...discordCfg, label: e.target.value })}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="hint">مين يشوف الأيقونة؟</span>
              <select
                value={discordCfg.visibility}
                onChange={(e) => setDiscordCfg({ ...discordCfg, visibility: e.target.value })}
              >
                <option value="team">🛡 التيم والطاقم فقط (أدمن + مساعد + رافعون)</option>
                <option value="selected">✅ أعضاء محددون بالاختيار</option>
                <option value="admin">👑 الأدمن الرئيسي فقط</option>
                <option value="all">🌍 الجميع</option>
              </select>
            </label>
          </div>

          {discordCfg.visibility === "selected" && (
            <div className="box" style={{ marginTop: 12 }}>
              <div className="row" style={{ marginTop: 0 }}>
                <b>
                  اختيار الأعضاء المسموح لهم (
                  {users.length
                    ? discordCfg.allowedUserIds.filter((id) => users.some((u) => u.id === id)).length
                    : discordCfg.allowedUserIds.length}
                  )
                </b>
                <input
                  style={{ flex: 1, minWidth: 160 }}
                  placeholder="🔍 ابحث بالاسم أو البريد…"
                  value={discordSearch}
                  onChange={(e) => setDiscordSearch(e.target.value)}
                />
                <button type="button" className="btn g s" onClick={() => setDiscordCfg({ ...discordCfg, allowedUserIds: [] })}>
                  إلغاء تحديد الكل
                </button>
              </div>
              <p className="hint" style={{ margin: "0 0 8px", fontSize: 12 }}>
                تظهر أيقونة الديسكورد <b>للأعضاء المحدّدين بالعلامة فقط</b> (حتى الأدمن لو شلت عنه علامة الصح هتختفي من عنده فورًا!). اضغط <b>«حفظ»</b> بعد التعديل.
              </p>
              <div style={{ maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                {users
                  .filter((u) => {
                    const q = discordSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (u.name || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
                  })
                  .map((u) => {
                    const checked = discordCfg.allowedUserIds.includes(u.id);
                    return (
                      <label key={u.id} className="row" style={{ margin: 0, padding: "6px 8px", borderRadius: 8, background: checked ? "#5865f22e" : "transparent", border: checked ? "1px solid #5865f266" : "1px solid transparent", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? discordCfg.allowedUserIds.filter((id) => id !== u.id)
                              : [...new Set([...discordCfg.allowedUserIds, u.id])];
                            setDiscordCfg({ ...discordCfg, allowedUserIds: next });
                          }}
                        />
                        <b>{u.name}</b>
                        <span className="tag" style={{ fontSize: 10 }}>{ROLE_LABELS[u.role] || u.role}</span>
                        <span className="hint" style={{ fontSize: 12, direction: "ltr" }}>{u.email}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn c" onClick={() => saveDiscordCfg(null)}>💾 حفظ وإظهار الأيقونة الآن</button>
            {discordCfg.enabled && (
              <button className="btn g" onClick={() => saveDiscordCfg(false)}>🙈 إخفاء الأيقونة</button>
            )}
            {discordCfg.url && (
              <a href={discordCfg.url} target="_blank" rel="noopener noreferrer" className="btn g s">
                🔗 تجربة الرابط
              </a>
            )}
          </div>
        </div>
      )}

      {/* ACTIVITY LOG TAB (Who published what & Who liked/interacted on anything) */}
      {tab === "activity" && isSuper && (
        <div className="box">
          <div className="row" style={{ justifyContent: "space-between", marginTop: 0, flexWrap: "wrap" }}>
            <h3 style={{ margin: 0 }}>📜 مركز المتابعة (مين نزّل إيه ومين تفاعل)</h3>
            <button className="btn g s" onClick={load}>↻ تحديث</button>
          </div>

          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <button
              type="button"
              className={"btn s " + (actView === "uploads" ? "c" : "g")}
              onClick={() => setActView("uploads")}
            >
              📤 مين نزّل إيه ({(activity.logs || []).length})
            </button>
            <button
              type="button"
              className={"btn s " + (actView === "interactions" ? "p" : "g")}
              onClick={() => setActView("interactions")}
            >
              ❤️ مين عمل لايك وتفاعل ({(activity.interactions || []).length})
            </button>
          </div>

          {actView === "uploads" ? (
            <>
              {activity.summary?.length > 0 && (
                <>
                  <h4 style={{ margin: "12px 0 6px" }}>ملخص النشر لكل عضو / مشرف</h4>
                  <div className="feat" style={{ marginTop: 0 }}>
                    {activity.summary.map((s) => (
                      <div key={s.key}>
                        <b style={{ color: "var(--cyan)" }}>{s.actorName}</b>
                        <span>{ROLE_LABELS[s.actorRole] || s.actorRole || "عضو"} • {s.total} عملية نشر</span>
                        <span style={{ fontSize: 11, color: "var(--mu)" }}>
                          {Object.entries(s.counts || {})
                            .map(([k, v]) => `${ENT_LBL[k] || k}: ${v}`)
                            .join(" • ")}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="row" style={{ marginTop: 12 }}>
                {[["", "الكل"], ["anime", "أنمي"], ["episode", "حلقات"], ["manga", "مانجا"], ["chapter", "فصول"], ["music", "صوت/موسيقى"], ["news", "أخبار"], ["event", "أحداث"], ["work", "أعمال"], ["discord", "ديسكورد"]].map(([k, l]) => (
                  <button key={k || "all"} className={"btn s " + (actFilter === k ? "c" : "g")} onClick={() => setActFilter(k)}>
                    {l}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 10 }}>
                {(activity.logs || [])
                  .filter((x) => !actFilter || x.entityType === actFilter)
                  .map((x) => (
                    <div key={x.id} className="row" style={{ borderBottom: "1px solid var(--line)", padding: "8px 0", fontSize: 13 }}>
                      <span className={"tag" + (x.action === "delete" ? " bad" : x.action === "create" ? " ok" : "")}>
                        {ACT_LBL[x.action] || x.action}
                      </span>
                      <span className="tag gold">{ENT_LBL[x.entityType] || x.entityType}</span>
                      <b style={{ color: "var(--cyan)" }}>{x.actorName || "غير معروف"}</b>
                      <span className="hint" style={{ fontSize: 11 }}>({ROLE_LABELS[x.actorRole] || x.actorRole || "عضو"})</span>
                      <span style={{ flex: 1, minWidth: 160 }}>
                        <b>{x.title}</b>
                        {x.details ? <span className="hint"> — {x.details}</span> : null}
                      </span>
                      <span className="hint" style={{ fontSize: 11 }}>
                        {new Date(x.createdAt).toLocaleString("ar-EG")}
                      </span>
                    </div>
                  ))}
                {!(activity.logs || []).filter((x) => !actFilter || x.entityType === actFilter).length && (
                  <p className="hint">لا توجد نشاطات مسجّلة في هذا القسم بعد — أي نشر أو تعديل أو حذف جديد سيظهر هنا تلقائيًا.</p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="row" style={{ marginTop: 12, gap: 6 }}>
                {[
                  ["", "الكل"],
                  ["work_like", "❤️ لايكات الأعمال"],
                  ["work", "🎨 أعمال نُشرت"],
                  ["anime_fav", "♥ مفضلة الأنمي"],
                  ["anime_rating", "⭐ تقييمات"],
                  ["track_save", "🎵 حفظ أغاني"],
                  ["album_save", "💿 حفظ ألبومات"],
                  ["request", "🗳️ طلبات دبلجة"],
                  ["request_vote", "▲ تصويت"],
                  ["comment", "💬 تعليقات"],
                ].map(([k, l]) => (
                  <button key={k || "all"} className={"btn s " + (reactFilter === k ? "p" : "g")} onClick={() => setReactFilter(k)}>
                    {l}
                  </button>
                ))}
              </div>

              <div className="react-list" style={{ marginTop: 12 }}>
                {(activity.interactions || [])
                  .filter((x) => !reactFilter || x.kind === reactFilter)
                  .map((x) => (
                    <div key={x.id} className="react-row" style={{ cursor: "default" }}>
                      <a href={`/u/${x.userId}`} className="av" style={{ width: 38, height: 38, fontSize: 14, marginInlineStart: 0, flexShrink: 0 }}>
                        {x.userPhoto ? <img src={x.userPhoto} alt="" /> : (x.userName || "S")[0].toUpperCase()}
                      </a>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap", fontSize: 13 }}>
                          <a href={`/u/${x.userId}`} style={{ fontWeight: 800, color: "var(--cyan)" }}>{x.userName}</a>
                          <span className="tag" style={{ fontSize: 10.5 }}>{x.label}</span>
                          <a href={x.targetHref} style={{ fontWeight: 700, color: "#fff" }}>«{x.targetTitle}»</a>
                        </div>
                        {x.detail && <div className="hint" style={{ fontSize: 12, marginTop: 2 }}>{x.detail}</div>}
                      </div>
                      {x.createdAt && (
                        <span className="hint" style={{ fontSize: 11, flexShrink: 0 }}>
                          {new Date(x.createdAt).toLocaleString("ar-EG")}
                        </span>
                      )}
                    </div>
                  ))}
                {!(activity.interactions || []).filter((x) => !reactFilter || x.kind === reactFilter).length && (
                  <p className="hint">لا توجد تفاعلات مسجّلة في هذا التصنيف بعد.</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* USERS TAB */}
      {tab === "users" && has("users:view") && (
        <div className="box">
          <h3>👥 المستخدمون والرتب ({users.length})</h3>
          {!isSuper && (
            <p className="hint">بصفتك أدمن مساعد يمكنك حظر/فك حظر الأعضاء العاديين فقط.</p>
          )}
          {users.map((u) => {
            const lockedAdmin = u.role === "ADMIN" || u.isLockedAdmin;
            const canBanThis = !lockedAdmin && u.id !== me.id && (isSuper || u.role === "USER");
            return (
              <div className="row" key={u.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
                <b>{u.name}{u.tier >= 4 ? " 💎" : u.tier ? " 👑" : ""}</b>
                <span className={"tag" + (lockedAdmin ? " gold" : u.role !== "USER" ? " ok" : "")}>
                  {ROLE_LABELS[u.role] || u.role}
                </span>
                {u.tier > 0 && (
                  <span className={"tag" + (u.tier >= 4 ? " gold" : " ok")}>
                    {u.tier >= 4 ? "Annual VIP" : u.tier === 3 ? "Max" : u.tier === 2 ? "Plus" : "Lite"}
                  </span>
                )}
                <span className="hint">
                  {u.email}
                  {u.premiumUntil ? " • ينتهي " + new Date(u.premiumUntil).toLocaleDateString("ar-EG") : ""}
                  {u.banned ? " • محظور" : ""}
                </span>

                {isSuper && !lockedAdmin && (
                  <select
                    value={ASSIGNABLE_ROLES.includes(u.role) ? u.role : "USER"}
                    onChange={async (ev) => {
                      const r = await J("/api/admin/users", "PATCH", { id: u.id, role: ev.target.value });
                      if (r.error) return say(r.error, true);
                      say(`تم تغيير رتبة ${u.name} إلى ${ROLE_LABELS[ev.target.value]}`);
                      load();
                    }}
                  >
                    {ASSIGNABLE_ROLES.map((rk) => <option key={rk} value={rk}>{ROLE_LABELS[rk]}</option>)}
                  </select>
                )}

                {canBanThis && (u.banned ? (
                  <button className="btn s" onClick={async () => { await J("/api/admin/users", "PATCH", { id: u.id, banned: false }); load(); }}>رفع الحظر</button>
                ) : (
                  <button
                    className="btn s g"
                    onClick={async () => {
                      const r = await askPrompt({
                        title: "حظر المستخدم",
                        message: "اكتب سبب الحظر (اختياري) وسيُمنع الحساب من الدخول:",
                        detail: `${u.name} • ${u.email}`,
                        placeholder: "مثال: مخالفة القوانين",
                        icon: "🚫",
                        confirmText: "تأكيد الحظر",
                        danger: true,
                      });
                      if (r !== null) {
                        await J("/api/admin/users", "PATCH", { id: u.id, banned: true, banReason: r });
                        load();
                      }
                    }}
                  >
                    حظر
                  </button>
                ))}

                {isSuper && [
                  { days: 7, tier: Math.max(u.tier || 0, 1), label: "+7 يوم" },
                  { days: 15, tier: 1, label: "+15 يوم Lite" },
                  { days: 30, tier: 2, label: "+30 يوم Plus" },
                  { days: 30, tier: 3, label: "+30 يوم Max" },
                  { days: 365, tier: 4, label: "💎 +سنة VIP", gold: true },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    className={"btn s " + (opt.gold ? "" : "g")}
                    style={opt.gold ? { background: "linear-gradient(135deg,#ffd65c,#ff9e2c)", color: "#201200" } : undefined}
                    onClick={async () => {
                      const r = await J("/api/admin/users", "PATCH", { id: u.id, days: opt.days, tier: opt.tier });
                      if (r?.error) return say(r.error, true);
                      say(`تم تفعيل ${opt.label} لـ ${u.name}`);
                      load();
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
                {isSuper && u.tier > 0 && (
                  <button className="btn s g" onClick={async () => { const r = await J("/api/admin/users", "PATCH", { id: u.id, clearPremium: true }); if (r?.error) return say(r.error, true); say(`تم إلغاء Premium لـ ${u.name}`); load(); }}>إلغاء Premium</button>
                )}
                {isSuper && (
                  <button
                    className="btn s c"
                    onClick={async () => {
                      setDecoGrant({ userId: u.id, userName: u.name, frameKey: "jojo_jotaro", amount: 3, unit: "days", permanent: false });
                      const [list, uq] = await Promise.all([
                        J(`/api/admin/decorations?userId=${encodeURIComponent(u.id)}`),
                        J(`/api/admin/decorations?unique=1`),
                      ]);
                      setUserDecos(Array.isArray(list) ? list : []);
                      setUniqueOwners(uq && !uq.error ? uq : {});
                    }}
                  >
                    🎨 إطارات حصرية
                  </button>
                )}
                {isSuper && !lockedAdmin && u.id !== me.id && (
                  <button
                    className="btn s g"
                    style={{ color: "#ff8da1" }}
                    onClick={() =>
                      del(
                        "/api/admin/users?id=" + u.id,
                        `هل أنت متأكد من حذف هذا الحساب نهائيًا؟`,
                        {
                          title: "تحذير: حذف حساب عضو",
                          detail: `${u.name} • ${u.email}`,
                          doubleConfirm: true,
                          secondTitle: "تأكيد أخير قبل الحذف النهائي",
                          secondMessage: "سيُحذف الحساب وبياناته نهائيًا ولا يمكن التراجع بعد الضغط!",
                          secondConfirmText: "نعم، احذف الحساب",
                        }
                      )
                    }
                  >
                    🗑 حذف
                  </button>
                )}
              </div>
            );
          })}

          {isSuper && decoGrant && (
            <div className="box" style={{ borderColor: "#facc15", marginTop: 14 }}>
              <div className="row" style={{ margin: "0 0 8px", justifyContent: "space-between" }}>
                <h4 style={{ margin: 0, color: "#facc15" }}>🎁 إعطاء إطارات حصرية (JoJo & JJK) لـ {decoGrant.userName}</h4>
                <button type="button" className="btn g s" onClick={() => setDecoGrant(null)}>✕ إغلاق</button>
              </div>
              <div className="row">
                <select
                  value={decoGrant.frameKey}
                  onChange={(e) => setDecoGrant({ ...decoGrant, frameKey: e.target.value })}
                >
                  <option value="ALL">⭐ جميع الإطارات الحصرية المتاحة ({PAID_FRAME_KEYS.length} إطار)</option>
                  {PAID_FRAME_KEYS.map((k) => {
                    const isUq = UNIQUE_FRAME_KEYS.includes(k);
                    const owner = isUq ? uniqueOwners[k] : null;
                    const suffix = isUq
                      ? owner
                        ? ` — [1/1 مملوك لـ ${owner.userName}]`
                        : " — [1/1 حصري لشخص واحد]"
                      : "";
                    return (
                      <option key={k} value={k}>
                        {FRAMES[k]?.n || k}{suffix}
                      </option>
                    );
                  })}
                  {PAID_BANNER_KEYS.map((k) => {
                    const isUq = UNIQUE_BANNER_KEYS.includes(k);
                    const owner = isUq ? uniqueOwners[`banner:${k}`] : null;
                    const suffix = isUq
                      ? owner
                        ? ` — [1/1 مملوك لـ ${owner.userName}]`
                        : " — [1/1 حصري لشخص واحد]"
                      : "";
                    return (
                      <option key={`banner:${k}`} value={`banner:${k}`}>
                        🖼️ {BANNER_DECOS[k]?.n || k} (بانر){suffix}
                      </option>
                    );
                  })}
                  {PAID_BANNER_FX_KEYS.map((k) => {
                    const isUq = UNIQUE_BANNER_FX_KEYS.includes(k);
                    const owner = isUq ? uniqueOwners[`bfx:${k}`] : null;
                    const lbl = BANNER_FX.find((x) => x.key === k)?.label || k;
                    const suffix = isUq
                      ? owner
                        ? ` — [1/1 مملوك لـ ${owner.userName}]`
                        : " — [1/1 حصري لشخص واحد]"
                      : "";
                    return (
                      <option key={`bfx:${k}`} value={`bfx:${k}`}>
                        🎬 {lbl} (مؤثر بانر){suffix}
                      </option>
                    );
                  })}
                </select>
                <label className="row" style={{ margin: 0, gap: 5, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(decoGrant.permanent)}
                    onChange={(e) => setDecoGrant({ ...decoGrant, permanent: e.target.checked })}
                  />
                  دائم (مدى الحياة)
                </label>
                {!decoGrant.permanent && (
                  <>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      style={{ width: 90 }}
                      value={decoGrant.amount}
                      onChange={(e) => setDecoGrant({ ...decoGrant, amount: Number(e.target.value) || 1 })}
                    />
                    <select
                      value={decoGrant.unit}
                      onChange={(e) => setDecoGrant({ ...decoGrant, unit: e.target.value })}
                    >
                      <option value="days">أيام</option>
                      <option value="hours">ساعات</option>
                    </select>
                  </>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    const r = await J("/api/admin/decorations", "POST", decoGrant);
                    if (r?.error) return say(r.error, true);
                    const skippedNote = r.skipped?.length ? ` (تم تخطي: ${r.skipped.join("، ")})` : "";
                    say(`✅ تم فتح ${r.count > 1 ? r.count + " إطارات" : "الإطار"} لـ ${decoGrant.userName} (${r.durationLabel})${skippedNote}`);
                    const [list, uq] = await Promise.all([
                      J(`/api/admin/decorations?userId=${encodeURIComponent(decoGrant.userId)}`),
                      J(`/api/admin/decorations?unique=1`),
                    ]);
                    setUserDecos(Array.isArray(list) ? list : []);
                    setUniqueOwners(uq && !uq.error ? uq : {});
                  }}
                >
                  🎁 تفعيل الآن
                </button>
              </div>
              {userDecos.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <span className="hint" style={{ fontSize: 12, display: "block", marginBottom: 6 }}>الإطارات المفعّلة حاليًا:</span>
                  <div className="row" style={{ margin: 0, gap: 6 }}>
                    {userDecos.map((d) => (
                      <span key={d.frameKey} className="tag gold" style={{ gap: 6 }}>
                        {d.frameKey.startsWith("banner:")
                          ? `🖼️ ${BANNER_DECOS[d.frameKey.slice(7)]?.n || d.frameKey}`
                          : d.frameKey.startsWith("bfx:")
                          ? `🎬 ${BANNER_FX.find((x) => x.key === d.frameKey.slice(4))?.label || d.frameKey}`
                          : FRAMES[d.frameKey]?.n || d.frameKey}
                        <small style={{ opacity: 0.85 }}>
                          ({d.expiresAt ? new Date(d.expiresAt).toLocaleDateString("ar-EG") : "دائم"})
                        </small>
                        <button
                          type="button"
                          style={{ background: "none", border: 0, cursor: "pointer", color: "#ff8da1", fontWeight: 800, padding: 0 }}
                          title="سحب الإطار"
                          onClick={async () => {
                            const r = await J(`/api/admin/decorations?userId=${encodeURIComponent(decoGrant.userId)}&frameKey=${encodeURIComponent(d.frameKey)}`, "DELETE");
                            if (r?.error) return say(r.error, true);
                            setUserDecos((cur) => cur.filter((x) => x.frameKey !== d.frameKey));
                            const uq = await J(`/api/admin/decorations?unique=1`);
                            setUniqueOwners(uq && !uq.error ? uq : {});
                            say("تم سحب الإطار");
                          }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      className="btn g s"
                      style={{ color: "#ff8da1", fontSize: 11 }}
                      onClick={async () => {
                        await J(`/api/admin/decorations?userId=${encodeURIComponent(decoGrant.userId)}&frameKey=ALL`, "DELETE");
                        setUserDecos([]);
                        const uq = await J(`/api/admin/decorations?unique=1`);
                        setUniqueOwners(uq && !uq.error ? uq : {});
                        say("تم سحب جميع الإطارات المدفوعة");
                      }}
                    >
                      سحب الكل
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PAYMENTS TAB */}
      {tab === "pay" && has("payments:manage") && (
        <div className="box">
          <h3>💳 طلبات الدفع والتبرعات</h3>
          {pays.map((p) => {
            const isDon = p.kind === "donation";
            const cleanRef = String(p.ref || "").replace(/^(DECO|BDECO|BFX):[^|]+\|/i, "");
            return (
              <div className="row" key={p.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0", alignItems: "center", gap: 10 }}>
                {p.receipt ? <ImagePreview src={p.receipt} alt="إيصال التحويل" size={50} radius={8} /> : null}
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap" }}>
                    <b>{p.user?.name || "عضو"}</b>
                    <span className={"tag" + (isDon ? " ok" : "")}>
                      {p.kind === "banner_fx"
                        ? `مؤثر بانر: ${BANNER_FX.find((x) => x.key === String(p.ref || "").match(/^BFX:([a-z0-9_]+)\|/i)?.[1])?.label || "حصري"}`
                        : p.kind === "banner_deco"
                        ? `بانر: ${BANNER_DECOS[String(p.ref || "").match(/^BDECO:([a-z0-9_]+)\|/i)?.[1] || ""]?.n || "حصري"}`
                        : p.kind === "decoration"
                        ? `إطار: ${FRAMES[String(p.ref || "").match(/^DECO:([a-z0-9_]+)\|/i)?.[1] || ""]?.n || "حصري"}`
                        : p.kind === "premium"
                        ? p.plan === 250
                          ? "Annual VIP (سنة)"
                          : p.plan === 35 || p.plan === 30
                          ? "Max " + p.plan
                          : p.plan === 25 || p.plan === 20
                          ? "Plus " + p.plan
                          : "Lite " + p.plan
                        : "💖 تبرع"}{" "}
                      {p.amount} ج
                    </span>
                    <span className={"tag" + (isDon || p.status === "received" || p.status === "approved" ? " ok" : p.status === "rejected" ? " bad" : " gold")}>
                      {isDon ? "✔ تم الاستلام تلقائيًا" : p.status === "approved" ? "✔ مؤكّد" : p.status === "rejected" ? "مرفوض" : "قيد المراجعة"}
                    </span>
                  </div>
                  <span className="hint" style={{ fontSize: 12 }}>
                    {p.phone && p.phone !== "—" ? `📱 ${p.phone} • ` : ""}{cleanRef ? `عملية: ${cleanRef} • ` : ""}{new Date(p.createdAt).toLocaleString("ar-EG")}
                  </span>
                </div>
                {!isDon && p.status === "pending" && (
                  <>
                    <button className="btn s" onClick={async () => { await J("/api/payments", "PATCH", { id: p.id, action: "approve" }); load(); }}>تأكيد</button>
                    <button className="btn s g" onClick={async () => { await J("/api/payments", "PATCH", { id: p.id, action: "reject" }); load(); }}>رفض</button>
                  </>
                )}
              </div>
            );
          })}
          {!pays.length && <p className="hint">لا توجد طلبات دفع بعد.</p>}
        </div>
      )}
    </>
  );
}
