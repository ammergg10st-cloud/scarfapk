import { db } from "@/lib/db";
import { needPerm, needAdmin, guard } from "@/lib/auth";
import { notifyNewContent, markNotificationsRemoved } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

function normalizePdfUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("/api/manga/chapters/file/")) return s;
  if (!/^https?:\/\//i.test(s)) return "";
  // Google Drive share link -> preview embed URL
  const gd = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]+)/);
  if (gd) return `https://drive.google.com/file/d/${gd[1]}/preview`;
  return s.slice(0, 800);
}

export const POST = guard(async (req) => {
  const me = await needPerm("manga:manage");
  const b = await req.json();
  const num = +b.num;
  if (!b.mangaId || !(num > 0)) return Response.json({ error: "اختر المانجا وأدخل رقم الفصل" }, { status: 400 });

  const chunkedPdf = Boolean(b.chunkedPdf);
  const pdfUrl = chunkedPdf ? "" : normalizePdfUrl(b.pdfUrl);

  const pages = Array.isArray(b.pages)
    ? b.pages
        .map((p) => (typeof p === "string" ? p.trim() : ""))
        .filter((s) => /^https?:\/\//i.test(s) || s.startsWith("data:image/"))
    : String(b.pages || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s) || s.startsWith("data:image/"));

  if (!chunkedPdf && !pdfUrl && !pages.length) {
    return Response.json({ error: "أضف صورة واحدة على الأقل أو ملف / رابط PDF" }, { status: 400 });
  }

  const ch = await db.mangaChapter.create({
    data: {
      mangaId: b.mangaId,
      num,
      title: String(b.title || "").trim().slice(0, 120),
      pages: JSON.stringify(pages),
      pdfUrl: pdfUrl || "",
      hasChunks: false,
      sizeBytes: chunkedPdf ? Math.max(0, Number(b.sizeBytes || 0)) : 0,
    },
  });

  const mg = await db.manga.findUnique({ where: { id: b.mangaId }, select: { title: true } }).catch(() => null);
  await notifyNewContent({
    title: `${mg?.title || "مانجا"} — الفصل ${num}`,
    body: ch.title || (chunkedPdf || pdfUrl ? "تم نشر فصل PDF جديد!" : "تم نشر فصل جديد!"),
    link: `/manga/${b.mangaId}?ch=${ch.id}`,
    kind: "chapter",
  });
  await logActivity({
    user: me,
    action: "create",
    entityType: "chapter",
    entityId: ch.id,
    title: `${mg?.title || "مانجا"} — فصل ${num}`,
    details: ch.title || (chunkedPdf || pdfUrl ? "PDF" : `${pages.length} صفحة`),
  });
  return Response.json(ch);
});

export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.mangaChapter.findUnique({ where: { id }, select: { num: true, title: true } });
  await db.mangaChapter.delete({ where: { id } });
  await markNotificationsRemoved([`?ch=${id}`]);
  await logActivity({ user: me, action: "delete", entityType: "chapter", entityId: id || "", title: cur ? `فصل ${cur.num} ${cur.title || ""}`.trim() : id || "" });
  return Response.json({ ok: true });
});
