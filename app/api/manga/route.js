import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
import { normalizeCategoryInput } from "@/lib/categories.mjs";

export const GET = guard(async () => {
  const u = await getUser();
  const canAll = can(u, "manga:manage");
  const list = await db.manga.findMany({
    where: canAll ? {} : { hidden: false },
    orderBy: { createdAt: "desc" },
    include: { chapters: { orderBy: { num: "asc" } } },
  });
  return Response.json(list);
});

export const POST = guard(async (req) => {
  const me = await needPerm("manga:manage");
  const b = await req.json();
  if (!b.title?.trim()) return Response.json({ error: "اكتب اسم المانجا" }, { status: 400 });
  const m = await db.manga.create({
    data: {
      title: String(b.title).trim().slice(0, 120),
      orig: String(b.orig || "").trim().slice(0, 120),
      description: String(b.description || "").trim().slice(0, 1000),
      category: normalizeCategoryInput(b.category),
      status: String(b.status || "مستمر"),
      cover: typeof b.cover === "string" ? b.cover : "",
    },
  });
  await notifyNewContent({ title: m.title, body: `${m.category} • مانجا جديدة على Scarf`, link: `/manga/${m.id}`, kind: "manga" });
  await logActivity({ user: me, action: "create", entityType: "manga", entityId: m.id, title: m.title, details: m.category });
  return Response.json(m);
});
