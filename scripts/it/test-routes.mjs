import assert from "node:assert/strict";
process.env.CLOUDFLARE_ACCOUNT_ID = "acc"; process.env.CLOUDFLARE_STREAM_API_TOKEN = "SECRET_TOKEN_123";
// Cloudflare وهمي
const cf = { state: "pendingupload", ready: false, deleteOk: true, calls: [] };
globalThis.fetch = async (url, o = {}) => {
  const m = o.method || "GET"; cf.calls.push(m + " " + url);
  if (m === "POST") return new Response("", { status: 201, headers: { Location: "https://upload.videodelivery.net/tus/one-time-abc", "stream-media-id": "vid-1" } });
  if (m === "DELETE") return new Response("{}", { status: cf.deleteOk ? 200 : 500 });
  return new Response(JSON.stringify({ success: true, result: { uid: "vid-1", readyToStream: cf.ready, status: { state: cf.state }, thumbnail: "https://customer-z.cloudflarestream.com/vid-1/thumbnails/thumbnail.jpg", playback: { hls: "https://customer-z.cloudflarestream.com/vid-1/manifest/video.m3u8" }, duration: 1300 } }), { status: 200 });
};
const { db } = await import("../../lib/db.js");
const E = await import("../../app/api/episodes/route.js");
const EI = await import("../../app/api/episodes/[id]/route.js");
const INIT = await import("../../app/api/stream/init/route.js");
const RES = await import("../../app/api/stream/resume/route.js");
const SYNC = await import("../../app/api/stream/sync/route.js");
const req = (b) => new Request("http://x/api", { method: "POST", body: JSON.stringify(b) });
const ctx = (id) => ({ params: { id } });
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };
let id;
await t("1) إنشاء حلقة: تُحفظ بيانات الحلقة بحالة pending", async () => { const r = await E.POST(req({ animeId: "a1", season: 1, num: 3, title: "الحلقة الثالثة", description: "وصف" })); assert.equal(r.status, 200); id = (await r.json()).id; assert.equal(db._rows.get(id).uploadStatus, "pending"); assert.equal(db._rows.get(id).title, "الحلقة الثالثة"); });
await t("2) منع تكرار نفس الموسم/الحلقة (409)", async () => assert.equal((await E.POST(req({ animeId: "a1", season: 1, num: 3 }))).status, 409));
await t("3) رفض بيانات ناقصة (400)", async () => assert.equal((await E.POST(req({ animeId: "a1" }))).status, 400));
await t("4) رفض صيغة غير مدعومة (mkv) قبل الاتصال بـ Cloudflare", async () => { cf.calls.length = 0; const r = await INIT.POST(req({ episodeId: id, size: 100, name: "a.mkv", type: "video/x-matroska" })); assert.equal(r.status, 400); assert.equal(cf.calls.length, 0); });
await t("5) بدء الرفع: يرجع رابط الرفع فقط، التوكن لا يظهر، الحالة uploading", async () => {
  const r = await INIT.POST(req({ episodeId: id, size: 8e9, name: "ep3.mp4", type: "video/mp4" })); const txt = await r.text();
  assert.equal(r.status, 200); assert.ok(txt.includes("one-time-abc")); assert.ok(!txt.includes("SECRET_TOKEN_123"));
  const row = db._rows.get(id); assert.equal(row.uploadStatus, "uploading"); assert.equal(row.streamUid, "vid-1");
});
await t("6) استكمال الرفع: يعيد نفس الرابط", async () => { const r = await RES.POST(req({ episodeId: id })); assert.equal((await r.json()).uploadUrl, "https://upload.videodelivery.net/tus/one-time-abc"); });
await t("7) المعالجة جارية => processing", async () => { cf.state = "inprogress"; const r = await SYNC.POST(req({ episodeId: id })); const j = await r.json(); assert.equal(j.uploadStatus, "processing"); assert.ok(!("uploadUrl" in j)); });
await t("8) اكتمال المعالجة => ready مع الصورة المصغرة ورابط HLS والمدة، ويُمسح رابط الرفع", async () => { cf.ready = true; const j = await (await SYNC.POST(req({ episodeId: id }))).json(); assert.equal(j.uploadStatus, "ready"); assert.match(j.hlsUrl, /manifest\/video\.m3u8$/); assert.match(j.thumbnailUrl, /thumbnail\.jpg$/); assert.equal(j.duration, 1300); assert.equal(db._rows.get(id).uploadUrl, ""); });
await t("9) رفع قابل للاستكمال غير متاح بعد الاكتمال (409)", async () => assert.equal((await RES.POST(req({ episodeId: id }))).status, 409));
await t("10) فشل المعالجة => failed مع سبب", async () => { cf.ready = false; cf.state = "error"; const r = await fetch("x"); db._rows.get(id).uploadStatus = "processing"; const orig = globalThis.fetch; globalThis.fetch = async (u, o = {}) => (o.method ? orig(u, o) : new Response(JSON.stringify({ success: true, result: { readyToStream: false, status: { state: "error", errorReasonText: "unsupported codec" } } }), { status: 200 })); const j = await (await SYNC.POST(req({ episodeId: id }))).json(); globalThis.fetch = orig; assert.equal(j.uploadStatus, "failed"); assert.equal(j.uploadError, "unsupported codec"); });
await t("11) تعديل بيانات الحلقة (عنوان/وصف/موسم/رقم/موعد)", async () => { const r = await EI.PATCH(new Request("http://x", { method: "PATCH", body: JSON.stringify({ title: "عنوان جديد", description: "وصف جديد", season: 2, num: 9, publishAt: "2030-01-01T10:00" }) }), ctx(id)); const j = await r.json(); assert.equal(j.title, "عنوان جديد"); assert.equal(j.season, 2); assert.equal(j.num, 9); assert.ok(!("uploadUrl" in j)); assert.equal(new Date(j.publishAt).getFullYear(), 2030); });
await t("12) حذف الحلقة عندما يفشل حذف الفيديو من Cloudflare: لا تُحذف الحلقة (502)", async () => { cf.deleteOk = false; const r = await EI.DELETE(new Request("http://x", { method: "DELETE" }), ctx(id)); assert.equal(r.status, 502); assert.ok(db._rows.has(id)); });
await t("13) حذف الحلقة بنجاح: يُحذف الفيديو من Cloudflare والحلقة من Neon", async () => { cf.deleteOk = true; cf.calls.length = 0; const r = await EI.DELETE(new Request("http://x", { method: "DELETE" }), ctx(id)); assert.equal(r.status, 200); assert.ok(!db._rows.has(id)); assert.ok(cf.calls.some((c) => c.startsWith("DELETE") && c.endsWith("/vid-1"))); });
await t("14) خطأ في اتصال Cloudflare عند البدء => 502 برسالة مفهومة بدون كشف أسرار", async () => { const r0 = await E.POST(req({ animeId: "a2", num: 1 })); const eid = (await r0.json()).id; const orig = globalThis.fetch; globalThis.fetch = async () => new Response("Forbidden SECRET_TOKEN_123", { status: 403 }); const r = await INIT.POST(req({ episodeId: eid, size: 10, name: "a.webm", type: "video/webm" })); globalThis.fetch = orig; assert.equal(r.status, 502); assert.ok(!(await r.text()).includes("SECRET_TOKEN_123")); });
console.log(`\nكل اختبارات مسارات الـAPI نجحت (${n})`);
