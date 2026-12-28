import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";
import { ROOM_EMOJIS, parsePoll } from "@/lib/rooms.mjs";

export const dynamic = "force-dynamic";

export const POST = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const room = await db.watchRoom.findUnique({ where: { id } });
  if (!room || room.closed) return Response.json({ error: "الغرفة غير موجودة" }, { status: 404 });

  if (room.privacy === "invite" && room.hostId !== u.id && !isAdmin(u)) {
    const mem = await db.watchRoomMember.findUnique({ where: { roomId_userId: { roomId: id, userId: u.id } } });
    if (!mem) return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  const b = await req.json();
  const type = String(b.type || "chat");

  // 1) Floating Live Emoji Reaction
  if (type === "reaction") {
    const emoji = String(b.emoji || "");
    if (!ROOM_EMOJIS.includes(emoji)) return Response.json({ error: "إيموجي غير صالح" }, { status: 400 });
    const row = await db.watchRoomReaction.create({
      data: { roomId: id, userId: u.id, userName: u.name || "عضو", emoji },
    });
    // Opportunistic cleanup of reactions older than 2 minutes
    db.watchRoomReaction.deleteMany({ where: { roomId: id, createdAt: { lt: new Date(Date.now() - 120000) } } }).catch(() => {});
    return Response.json({ ok: true, reaction: row });
  }

  // 2) Create a live quick poll
  if (type === "poll_create") {
    const question = String(b.question || "").trim().slice(0, 120);
    const options = Array.isArray(b.options)
      ? b.options.map((x) => String(x || "").trim().slice(0, 60)).filter(Boolean).slice(0, 5)
      : [];
    if (question.length < 2 || options.length < 2) {
      return Response.json({ error: "اكتب سؤالًا وخيارين على الأقل" }, { status: 400 });
    }
    const poll = await db.watchRoomPoll.create({
      data: { roomId: id, userId: u.id, question, options: JSON.stringify(options), votes: "{}" },
    });
    await db.watchRoomMessage.create({
      data: { roomId: id, userId: u.id, kind: "system", text: `📊 بدأ ${u.name} تصويت: «${question}»` },
    });
    return Response.json({ ok: true, poll: parsePoll(poll) });
  }

  // 3) Vote in a live poll
  if (type === "poll_vote") {
    const pollId = String(b.pollId || "");
    const idx = Number(b.optionIndex);
    const poll = await db.watchRoomPoll.findFirst({ where: { id: pollId, roomId: id } });
    if (!poll) return Response.json({ error: "التصويت غير موجود" }, { status: 404 });
    const parsed = parsePoll(poll);
    if (!Number.isInteger(idx) || idx < 0 || idx >= parsed.options.length) {
      return Response.json({ error: "خيار غير صالح" }, { status: 400 });
    }
    const votes = { ...parsed.votes, [u.id]: idx };
    const updated = await db.watchRoomPoll.update({
      where: { id: pollId },
      data: { votes: JSON.stringify(votes) },
    });
    return Response.json({ ok: true, poll: parsePoll(updated) });
  }

  // 4) Regular Chat Message
  const text = String(b.text || "").trim().slice(0, 400);
  if (!text) return Response.json({ error: "اكتب رسالة" }, { status: 400 });
  const msg = await db.watchRoomMessage.create({
    data: { roomId: id, userId: u.id, kind: "chat", text },
  });
  return Response.json({
    ok: true,
    message: {
      id: msg.id,
      userId: u.id,
      userName: u.name,
      userPhoto: u.photo || "",
      kind: "chat",
      text: msg.text,
      createdAt: msg.createdAt,
    },
  });
});
