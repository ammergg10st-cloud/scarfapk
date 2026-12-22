import { db } from "@/lib/db";
import { needPerm, needAdmin, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  await needPerm("manga:manage");
  const b = await req.json();
  const num = +b.num;
  if (!b.mangaId || !(num > 0)) return Response.json({ error: "اختر المانجا وأدخل رقم الفصل" }, { status: 400 });
  const pages = Array.isArray(b.pages)
    ? b.pages.filter((p) => typeof p === "string" && p.trim())
    : String(b.pages || "")
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s) || s.startsWith("data:image/"));
  if (!pages.length) return Response.json({ error: "أضف صفحة صورة واحدة على الأقل" }, { status: 400 });
  const ch = await db.mangaChapter.create({
    data: {
      mangaId: b.mangaId,
      num,
      title: String(b.title || "").trim().slice(0, 120),
      pages: JSON.stringify(pages),
    },
  });
  return Response.json(ch);
});

export const DELETE = guard(async (req) => {
  await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  await db.mangaChapter.delete({ where: { id } });
  return Response.json({ ok: true });
});
