// الاتصال بـ Cloudflare Stream. كل الدوال تأخذ env و fetch كمعاملات لتسهيل الاختبار.
const need = (env, k) => { if (!env[k]) throw new Error(`Missing env ${k}`); return env[k]; };
const base = (env) => `https://api.cloudflare.com/client/v4/accounts/${need(env, "CLOUDFLARE_ACCOUNT_ID")}/stream`;
const auth = (env) => ({ Authorization: `Bearer ${need(env, "CLOUDFLARE_STREAM_API_TOKEN")}` });
const scrub = (env, m) => (env.CLOUDFLARE_STREAM_API_TOKEN ? String(m).split(env.CLOUDFLARE_STREAM_API_TOKEN).join("***") : String(m));
const b64 = (s) => Buffer.from(String(s), "utf8").toString("base64");

// ينشئ رفعًا قابلًا للاستكمال (tus). التوكن يبقى في السيرفر؛ المتصفح يستلم رابط الرفع المؤقت فقط.
export async function createTusUpload(env, f, { size, name }) {
  const r = await f(base(env) + "?direct_user=true", { method: "POST", headers: { ...auth(env), "Tus-Resumable": "1.0.0", "Upload-Length": String(size), "Upload-Metadata": `name ${b64(name || "episode")}` } });
  if (!r.ok) throw new Error(scrub(env, `Cloudflare ${r.status}: ${(await r.text()).slice(0, 200)}`));
  const uploadUrl = r.headers.get("location"), uid = r.headers.get("stream-media-id");
  if (!uploadUrl || !uid) throw new Error("Cloudflare لم يُرجع رابط الرفع");
  return { uploadUrl, uid };
}
export async function getVideo(env, f, uid) {
  const r = await f(`${base(env)}/${uid}`, { headers: auth(env), cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(`Cloudflare ${r.status}`);
  return j.result;
}
export async function deleteVideo(env, f, uid) {
  const r = await f(`${base(env)}/${uid}`, { method: "DELETE", headers: auth(env) });
  return r.ok || r.status === 404;
}
// تحويل حالة Cloudflare إلى حالاتنا: uploading / processing / ready / failed
export function mapVideoStatus(v) {
  const st = v?.status?.state;
  if (v?.readyToStream) return { uploadStatus: "ready", uploadError: "", uploadUrl: "", hlsUrl: v.playback?.hls || "", thumbnailUrl: v.thumbnail || "", duration: v.duration > 0 ? v.duration : null };
  if (st === "error") return { uploadStatus: "failed", uploadError: String(v.status.errorReasonText || v.status.errorReasonCode || "فشلت معالجة الفيديو").slice(0, 200) };
  if (st === "pendingupload") return { uploadStatus: "uploading" };
  return { uploadStatus: "processing" };
}
