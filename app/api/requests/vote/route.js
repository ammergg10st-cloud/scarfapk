import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  const me = await needUser();
  const b = await req.json();
  const requestId = String(b.requestId || "").trim();
  if (!requestId) return Response.json({ error: "معرّف مفقود" }, { status: 400 });

  const exists = await db.animeRequest.findUnique({ where: { id: requestId }, select: { id: true } });
  if (!exists) return Response.json({ error: "الطلب غير موجود" }, { status: 404 });

  const prev = await db.animeRequestVote.findUnique({
    where: { userId_requestId: { userId: me.id, requestId } },
  });

  let voted = false;
  if (prev) {
    await db.animeRequestVote.delete({
      where: { userId_requestId: { userId: me.id, requestId } },
    });
    voted = false;
  } else {
    await db.animeRequestVote.create({
      data: { userId: me.id, requestId },
    });
    voted = true;
  }

  const voteCount = await db.animeRequestVote.count({ where: { requestId } });
  return Response.json({ ok: true, voted, voteCount });
});
