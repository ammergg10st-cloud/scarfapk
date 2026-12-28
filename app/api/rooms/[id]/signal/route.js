import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";

export const dynamic = "force-dynamic";

// WebRTC Mesh Voice Signaling (Offer / Answer / ICE Candidate) via Neon PostgreSQL
export const GET = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const sp = new URL(req.url).searchParams;
  const sinceMs = Number(sp.get("since") || 0);
  const sinceDate = new Date(sinceMs > 0 ? sinceMs : Date.now() - 30000);

  const room = await db.watchRoom.findUnique({ where: { id }, select: { id: true, hostId: true, privacy: true, closed: true } });
  if (!room || room.closed) return Response.json({ error: "الغرفة غير موجودة" }, { status: 404 });

  if (room.privacy === "invite" && room.hostId !== u.id && !isAdmin(u)) {
    const mem = await db.watchRoomMember.findUnique({ where: { roomId_userId: { roomId: id, userId: u.id } } });
    if (!mem) return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  const rows = await db.watchRoomSignal.findMany({
    where: { roomId: id, toId: u.id, createdAt: { gt: sinceDate } },
    orderBy: { createdAt: "asc" },
    take: 80,
  });

  // Delete fetched signals right after delivery so DB stays tiny
  if (rows.length > 0) {
    db.watchRoomSignal.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } }).catch(() => {});
  }
  // Purge any orphaned signals older than 2 minutes
  db.watchRoomSignal.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 120000) } } }).catch(() => {});

  return Response.json({
    signals: rows.map((r) => ({
      id: r.id,
      fromId: r.fromId,
      kind: r.kind,
      payload: r.payload,
      createdAt: r.createdAt,
    })),
    ts: Date.now(),
  });
});

export const POST = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const b = await req.json();

  const toId = String(b.toId || "").trim();
  const kind = String(b.kind || "").trim();
  const payload = String(b.payload || "");

  if (!toId || toId === u.id || !["offer", "answer", "ice"].includes(kind) || !payload || payload.length > 24000) {
    return Response.json({ error: "بيانات إشارة غير صالحة" }, { status: 400 });
  }

  const room = await db.watchRoom.findUnique({ where: { id }, select: { id: true, hostId: true, privacy: true, closed: true } });
  if (!room || room.closed) return Response.json({ error: "الغرفة غير موجودة" }, { status: 404 });

  if (room.privacy === "invite" && room.hostId !== u.id && !isAdmin(u)) {
    const mem = await db.watchRoomMember.findUnique({ where: { roomId_userId: { roomId: id, userId: u.id } } });
    if (!mem) return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  await db.watchRoomSignal.create({
    data: { roomId: id, fromId: u.id, toId, kind, payload },
  });

  return Response.json({ ok: true });
});
