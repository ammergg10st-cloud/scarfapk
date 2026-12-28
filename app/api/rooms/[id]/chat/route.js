import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";
import { ROOM_EMOJIS, ROOM_SOUND_KEYS, ROOM_CTRL_EVENTS, isValidVoiceDataUrl, parsePoll } from "@/lib/rooms.mjs";

export const dynamic = "force-dynamic";

export const POST = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const room = await db.watchRoom.findUnique({ where: { id } });
  if (!room || room.closed) return Response.json({ error: "الغرفة غير موجودة أو مغلقة" }, { status: 404 });

  const isHostOrAdmin = room.hostId === u.id || isAdmin(u);
  if (room.privacy === "invite" && !isHostOrAdmin) {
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
    db.watchRoomReaction.deleteMany({ where: { roomId: id, createdAt: { lt: new Date(Date.now() - 120000) } } }).catch(() => {});
    return Response.json({ ok: true, reaction: row });
  }

  // 2) Live Soundboard SFX (plays for everyone in the room)
  if (type === "sfx") {
    const key = String(b.sound || "");
    if (!ROOM_SOUND_KEYS.has(key)) return Response.json({ error: "مؤثر صوتي غير صالح" }, { status: 400 });
    const row = await db.watchRoomReaction.create({
      data: { roomId: id, userId: u.id, userName: u.name || "عضو", emoji: key },
    });
    db.watchRoomReaction.deleteMany({ where: { roomId: id, createdAt: { lt: new Date(Date.now() - 120000) } } }).catch(() => {});
    return Response.json({ ok: true, reaction: row });
  }

  // 3) Live Room Control Events (3-2-1 Countdown / Ready Check)
  if (type === "ctrl") {
    const event = String(b.event || "");
    if (!ROOM_CTRL_EVENTS.has(event)) return Response.json({ error: "حدث غير صالح" }, { status: 400 });
    if (event === "ctrl:countdown" && !isHostOrAdmin && !room.allowGuestCtrl) {
      return Response.json({ error: "صاحب الغرفة فقط يبدأ العدّاد" }, { status: 403 });
    }
    const row = await db.watchRoomReaction.create({
      data: { roomId: id, userId: u.id, userName: u.name || "عضو", emoji: event },
    });
    if (event === "ctrl:countdown") {
      await db.watchRoomMessage.create({
        data: { roomId: id, userId: u.id, kind: "system", text: `⏱️ بدأ ${u.name} العدّ التنازلي: 3... 2... 1... انطلق!` },
      });
    } else if (event === "ctrl:ready") {
      await db.watchRoomMessage.create({
        data: { roomId: id, userId: u.id, kind: "system", text: `🎯 ${u.name} عمل فحص جاهزية — اضغط «أنا جاهز ✅»!` },
      });
    }
    return Response.json({ ok: true, reaction: row });
  }

  // 4) Host Pinned Note
  if (type === "pin") {
    if (!isHostOrAdmin) return Response.json({ error: "صاحب الغرفة فقط يثبت رسالة" }, { status: 403 });
    const text = String(b.text || "").trim().slice(0, 220);
    await db.watchRoomMessage.deleteMany({ where: { roomId: id, kind: "pin" } });
    if (!text) return Response.json({ ok: true, pinnedNote: null });
    const pin = await db.watchRoomMessage.create({
      data: { roomId: id, userId: u.id, kind: "pin", text },
    });
    return Response.json({ ok: true, pinnedNote: { id: pin.id, text: pin.text, by: u.name } });
  }

  // 5) Short Voice Note in Chat (reliable fallback even on strict 4G/5G NATs!)
  if (type === "voice") {
    const audio = String(b.audio || "");
    if (!isValidVoiceDataUrl(audio)) {
      return Response.json({ error: "الملف الصوتي غير صالح أو أطول من اللازم (الحد الأقصى 10 ثوانٍ)" }, { status: 400 });
    }
    const msg = await db.watchRoomMessage.create({
      data: { roomId: id, userId: u.id, kind: "voice", text: audio },
    });
    // Keep only the latest 18 voice notes per room so Neon stays lean
    const oldVoices = await db.watchRoomMessage.findMany({
      where: { roomId: id, kind: "voice" },
      orderBy: { createdAt: "desc" },
      skip: 18,
      select: { id: true },
    });
    if (oldVoices.length > 0) {
      db.watchRoomMessage.deleteMany({ where: { id: { in: oldVoices.map((v) => v.id) } } }).catch(() => {});
    }
    return Response.json({
      ok: true,
      message: {
        id: msg.id,
        userId: u.id,
        userName: u.name,
        userPhoto: u.photo || "",
        kind: "voice",
        text: msg.text,
        createdAt: msg.createdAt,
      },
    });
  }

  // 6) Create a live quick poll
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

  // 7) Vote in a live poll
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

  // 8) Regular Chat Message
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
