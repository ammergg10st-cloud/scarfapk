import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { needUser, can, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  const u = await needUser();
  const { name, type, purpose } = await req.json();
  const t = String(type || "");
  const isMusicUpload = purpose === "music" && can(u, "music:manage");

  if (t.startsWith("video/") && !can(u, "episodes:upload") && !isMusicUpload) {
    return Response.json({ error: "غير مسموح برفع فيديو" }, { status: 403 });
  }
  if (t.startsWith("audio/") && !can(u, "music:manage")) {
    return Response.json({ error: "غير مسموح برفع صوت" }, { status: 403 });
  }
  if (!can(u, "upload:media") && !isMusicUpload && !t.startsWith("image/")) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  const { R2_ACCOUNT_ID, R2_ACCESS_KEY, R2_SECRET_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY || !R2_SECRET_KEY || !R2_BUCKET || !R2_PUBLIC_URL) {
    return Response.json(
      {
        error:
          "تخزين Cloudflare R2 غير مفعّل بعد على Vercel. أضف المتغيرات: R2_ACCOUNT_ID, R2_ACCESS_KEY, R2_SECRET_KEY, R2_BUCKET, R2_PUBLIC_URL (مجاني 10GB).",
        unconfigured: true,
      },
      { status: 503 }
    );
  }

  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY, secretAccessKey: R2_SECRET_KEY },
  });
  const key = Date.now() + "-" + String(name || "file").replace(/[^\w.\-]/g, "_");
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, ContentType: type || "application/octet-stream" }),
    { expiresIn: 3600 }
  );
  const pub = String(R2_PUBLIC_URL).replace(/\/$/, "");
  return Response.json({ uploadUrl, publicUrl: `${pub}/${key}` });
});
