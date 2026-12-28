import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Serves a single voice note as binary audio with long browser caching,
// so room polling NEVER re-downloads huge Base64 audio every few seconds!
export const GET = guard(async (_req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const msgId = params?.msgId;
  if (!id || !msgId) return new Response("Not found", { status: 404 });

  const room = await db.watchRoom.findUnique({
    where: { id },
    select: { id: true, hostId: true, privacy: true },
  });
  if (!room) return new Response("Not found", { status: 404 });

  if (room.privacy === "invite" && room.hostId !== u.id && !isAdmin(u)) {
    const mem = await db.watchRoomMember.findUnique({
      where: { roomId_userId: { roomId: id, userId: u.id } },
    });
    if (!mem) return new Response("Forbidden", { status: 403 });
  }

  const msg = await db.watchRoomMessage.findFirst({
    where: { id: msgId, roomId: id, kind: "voice" },
    select: { text: true },
  });
  if (!msg?.text?.startsWith("data:audio/")) {
    return new Response("Not found", { status: 404 });
  }

  const commaIdx = msg.text.indexOf(",");
  if (commaIdx === -1) return new Response("Invalid audio", { status: 500 });
  const header = msg.text.slice(5, commaIdx);
  const mime = header.split(";")[0] || "audio/webm";
  const b64 = msg.text.slice(commaIdx + 1);
  const buf = Buffer.from(b64, "base64");

  return new Response(buf, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(buf.length),
      "Cache-Control": "private, max-age=86400, immutable",
    },
  });
});
