import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { needUser, can, guard } from "@/lib/auth";
// رفع مباشر من المتصفح إلى Cloudflare R2.
export const POST = guard(async (req) => {
  const u = await needUser();
  const { name, type } = await req.json();
  const t = String(type || "");
  if (t.startsWith("video/") && !can(u, "episodes:upload")) return Response.json({ error: "غير مسموح برفع فيديو" }, { status: 403 });
  if (t.startsWith("audio/") && !can(u, "music:manage")) return Response.json({ error: "غير مسموح برفع صوت" }, { status: 403 });
  if (!can(u, "upload:media") && !t.startsWith("image/")) return Response.json({ error: "غير مسموح" }, { status: 403 });
  const s3 = new S3Client({ region: "auto", endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, credentials: { accessKeyId: process.env.R2_ACCESS_KEY, secretAccessKey: process.env.R2_SECRET_KEY } });
  const key = Date.now() + "-" + String(name || "file").replace(/[^\w.\-]/g, "_");
  const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, ContentType: type || "application/octet-stream" }), { expiresIn: 3600 });
  return Response.json({ uploadUrl, publicUrl: `${process.env.R2_PUBLIC_URL}/${key}` });
});
