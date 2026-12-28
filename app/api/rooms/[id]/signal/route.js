import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";

export const dynamic = "force-dynamic";

// WebRTC Mesh Voice Signaling (Offer / Answer / ICE Candidate) via Neon PostgreSQL
// IMPORTANT: Do NOT filter by client-supplied timestamp (`since`), because phone/PC
// clock skew against UTC server time silently drops every WebRTC offer/answer/ICE!
// Delivered signals are deleted immediately upon fetch, and stale orphans (> 2 min) are purged.
export const GET = guard(async (_req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  if (!id) return Response.json({ error: "غرفة غير صالحة" }, { status: 400 });

  const room = await db.watchRoom.findUnique({
    where: { id },
    select: { id: true, hostId: true, privacy: true, closed: true },
  });
  if (!room || room.closed) return Response.json({ error: "الغرفة غير موجودة" }, { status: 404 });

  if (room.privacy === "invite" && room.hostId !== u.id && !isAdmin(u)) {
    const mem = await db.watchRoomMember.findUnique({ where: { roomId_userId: { roomId: id, userId: u.id } } });
    if (!mem) return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  const cutoff = new Date(Date.now() - 120000);
  const rows = await db.watchRoomSignal.findMany({
    where: { roomId: id, toId: u.id, createdAt: { gt: cutoff } },
    orderBy: { createdAt: "asc" },
    take: 120,
  });

  if (rows.length > 0) {
    // Delete only the exact rows we fetched so concurrent incoming signals aren't lost
    await db.watchRoomSignal.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } }).catch(() => {});
  }

  // Opportunistic orphan cleanup (~20% of polls)
  if (Math.random() < 0.2) {
    db.watchRoomSignal.deleteMany({ where: { createdAt: { lt: cutoff } } }).catch(() => {});
  }

  return Response.json(
    {
      signals: rows.map((r) => ({
        id: r.id,
        fromId: r.fromId,
        kind: r.kind,
        payload: r.payload,
        createdAt: r.createdAt,
      })),
      ts: Date.now(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
});

export const POST = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const b = await req.json();

  const toId = String(b.toId || "").trim();
  const kind = String(b.kind || "").trim();
  const payload = String(b.payload || "");

  if (!toId || toId === u.id || !["offer", "answer", "ice"].includes(kind) || !payload || payload.length > 32000) {
    return Response.json({ error: "بيانات إشارة غير صالحة" }, { status: 400 });
  }

  const room = await db.watchRoom.findUnique({
    where: { id },
    select: { id: true, hostId: true, privacy: true, closed: true },
  });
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
