import { db } from "@/lib/db";
import { guard, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";

const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  photo: true,
  role: true,
  tier: true,
  premiumUntil: true,
};

function mapUser(u, extra = {}) {
  const info = permissionsFor(u);
  return {
    userId: u.id,
    name: u.name || "عضو",
    photo: u.photo || "",
    roleLabel: info.isAdmin ? "أدمن رئيسي" : info.canPanel ? info.label : "",
    isAdmin: info.isAdmin,
    tier: tierOf(u),
    ...extra,
  };
}

export const GET = guard(async (req) => {
  const sp = new URL(req.url).searchParams;
  const type = String(sp.get("type") || "").trim();
  const id = String(sp.get("id") || "").trim();
  if (!type || !id) {
    return Response.json({ error: "بيانات ناقصة" }, { status: 400 });
  }

  let title = "التفاعلات";
  let items = [];

  if (type === "work") {
    title = "المعجبون بالعمل";
    const rows = await db.workLike.findMany({
      where: { workId: id },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: USER_SELECT } },
    });
    items = rows.map((r) => mapUser(r.user, { createdAt: r.createdAt }));
  } else if (type === "anime") {
    title = "أضافوا الأنمي للمفضلة";
    const rows = await db.favorite.findMany({
      where: { animeId: id },
      take: 200,
      include: { user: { select: USER_SELECT } },
    });
    items = rows.map((r) => mapUser(r.user));
  } else if (type === "rating") {
    title = "تقييمات الأعضاء";
    const rows = await db.rating.findMany({
      where: { animeId: id },
      orderBy: { value: "desc" },
      take: 200,
      include: { user: { select: USER_SELECT } },
    });
    items = rows.map((r) => mapUser(r.user, { value: r.value }));
  } else if (type === "track") {
    title = "حفظوا / أعجبوا بالأغنية";
    const rows = await db.trackSave.findMany({
      where: { trackId: id },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: USER_SELECT } },
    });
    items = rows.map((r) => mapUser(r.user, { createdAt: r.createdAt }));
  } else if (type === "album") {
    title = "حفظوا الألبوم";
    const rows = await db.albumSave.findMany({
      where: { albumId: id },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: USER_SELECT } },
    });
    items = rows.map((r) => mapUser(r.user, { createdAt: r.createdAt }));
  } else if (type === "request") {
    title = "صوّتوا لهذا الطلب";
    const rows = await db.animeRequestVote.findMany({
      where: { requestId: id },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: USER_SELECT } },
    });
    items = rows.map((r) => mapUser(r.user, { createdAt: r.createdAt }));
  } else {
    return Response.json({ error: "نوع غير مدعوم" }, { status: 400 });
  }

  return Response.json({ title, total: items.length, items });
});
