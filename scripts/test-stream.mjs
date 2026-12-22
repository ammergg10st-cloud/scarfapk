import assert from "node:assert/strict";
import { createTusUpload, getVideo, deleteVideo, mapVideoStatus } from "../lib/stream.mjs";
const env = { CLOUDFLARE_ACCOUNT_ID: "acc123", CLOUDFLARE_STREAM_API_TOKEN: "tok456" };
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };
await t("إنشاء رفع tus: الترويسات والرابط والتوكن في السيرفر فقط", async () => {
  let seen; const f = async (url, o) => { seen = { url, o }; return new Response("", { status: 201, headers: { Location: "https://upload.videodelivery.net/tus/abc", "stream-media-id": "uid789" } }); };
  const r = await createTusUpload(env, f, { size: 5e9, name: "ep1.mp4" });
  assert.deepEqual(r, { uploadUrl: "https://upload.videodelivery.net/tus/abc", uid: "uid789" });
  assert.equal(seen.url, "https://api.cloudflare.com/client/v4/accounts/acc123/stream?direct_user=true");
  assert.equal(seen.o.method, "POST"); assert.equal(seen.o.headers.Authorization, "Bearer tok456");
  assert.equal(seen.o.headers["Tus-Resumable"], "1.0.0"); assert.equal(seen.o.headers["Upload-Length"], "5000000000");
  assert.equal(seen.o.headers["Upload-Metadata"], "name " + Buffer.from("ep1.mp4").toString("base64"));
  assert.ok(!JSON.stringify(r).includes("tok456"));
});
await t("فشل Cloudflare => خطأ واضح بدون كشف التوكن", async () => { const f = async () => new Response("denied", { status: 403 }); await assert.rejects(createTusUpload(env, f, { size: 1, name: "a" }), (e) => /403/.test(e.message) && !e.message.includes("tok456")); });
await t("متغير مفقود => خطأ", async () => assert.rejects(createTusUpload({}, async () => {}, { size: 1 }), /Missing env CLOUDFLARE_ACCOUNT_ID/));
await t("استجابة بدون Location => خطأ", async () => assert.rejects(createTusUpload(env, async () => new Response("", { status: 201 }), { size: 1, name: "a" }), /رابط الرفع/));
await t("جلب بيانات الفيديو + حذفه", async () => {
  const calls = []; const f = async (url, o = {}) => { calls.push([url, o.method || "GET"]); return o.method === "DELETE" ? new Response("{}", { status: 200 }) : new Response(JSON.stringify({ success: true, result: { uid: "u1", readyToStream: true } }), { status: 200 }); };
  assert.equal((await getVideo(env, f, "u1")).uid, "u1"); assert.equal(await deleteVideo(env, f, "u1"), true);
  assert.deepEqual(calls, [["https://api.cloudflare.com/client/v4/accounts/acc123/stream/u1", "GET"], ["https://api.cloudflare.com/client/v4/accounts/acc123/stream/u1", "DELETE"]]);
});
await t("حذف فيديو غير موجود (404) يُعتبر ناجحًا", async () => assert.equal(await deleteVideo(env, async () => new Response("", { status: 404 }), "x"), true));
await t("حالات المعالجة: جاهز", async () => { const m = mapVideoStatus({ readyToStream: true, thumbnail: "https://customer-x.cloudflarestream.com/u/thumbnails/thumbnail.jpg", playback: { hls: "https://customer-x.cloudflarestream.com/u/manifest/video.m3u8" }, duration: 1420.5 }); assert.equal(m.uploadStatus, "ready"); assert.match(m.hlsUrl, /m3u8$/); assert.match(m.thumbnailUrl, /thumbnail\.jpg$/); assert.equal(m.duration, 1420.5); assert.equal(m.uploadUrl, ""); });
await t("حالات المعالجة: جاري/فشل/رفع", async () => { assert.equal(mapVideoStatus({ readyToStream: false, status: { state: "inprogress" } }).uploadStatus, "processing"); assert.equal(mapVideoStatus({ status: { state: "pendingupload" } }).uploadStatus, "uploading"); const f = mapVideoStatus({ status: { state: "error", errorReasonText: "bad codec" } }); assert.equal(f.uploadStatus, "failed"); assert.equal(f.uploadError, "bad codec"); });
console.log(`\nكل اختبارات Cloudflare نجحت (${n})`);
