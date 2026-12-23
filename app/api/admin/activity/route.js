import { db } from "@/lib/db";
import { needAdmin, guard } from "@/lib/auth";

export const GET = guard(async (req) => {
  await needAdmin();
  const sp = new URL(req.url).searchParams;
  const entityType = String(sp.get("type") || "").trim();
  const actorId = String(sp.get("actorId") || "").trim();

  const where = {
    ...(entityType ? { entityType } : {}),
    ...(actorId ? { actorId } : {}),
  };

  const logs = await db.activityLog
    .findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 150,
    })
    .catch(() => []);

  const allCreate = await db.activityLog
    .findMany({
      where: { action: "create" },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        actorId: true,
        actorName: true,
        actorEmail: true,
        actorRole: true,
        entityType: true,
      },
    })
    .catch(() => []);

  const byActorMap = new Map();
  for (const row of allCreate) {
    const key = row.actorId || row.actorEmail || row.actorName || "unknown";
    if (!byActorMap.has(key)) {
      byActorMap.set(key, {
        key,
        actorId: row.actorId,
        actorName: row.actorName || "غير معروف",
        actorEmail: row.actorEmail || "",
        actorRole: row.actorRole || "",
        total: 0,
        counts: {},
      });
    }
    const entry = byActorMap.get(key);
    entry.total++;
    entry.counts[row.entityType] = (entry.counts[row.entityType] || 0) + 1;
  }

  const summary = [...byActorMap.values()].sort((a, b) => b.total - a.total);
  return Response.json({ logs, summary });
});
