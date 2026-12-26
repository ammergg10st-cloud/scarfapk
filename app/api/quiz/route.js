import { db } from "@/lib/db";
import { getUser, needUser, guard } from "@/lib/auth";
import { STATIC_QUESTIONS, buildDynamicAnimeQuestions } from "@/lib/quiz.mjs";

export const dynamic = "force-dynamic";

export const GET = guard(async () => {
  const me = await getUser();
  const [animeRows, myScore, topRows] = await Promise.all([
    db.anime
      .findMany({
        where: { hidden: false },
        select: { id: true, title: true, category: true, year: true },
        take: 60,
      })
      .catch(() => []),
    me
      ? db.quizScore.findUnique({ where: { userId: me.id } }).catch(() => null)
      : Promise.resolve(null),
    db.quizScore
      .findMany({
        orderBy: [{ bestScore: "desc" }, { totalPts: "desc" }],
        take: 5,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              photo: true,
              tier: true,
              premiumUntil: true,
              role: true,
              email: true,
            },
          },
        },
      })
      .catch(() => []),
  ]);

  const dynamicQs = buildDynamicAnimeQuestions(animeRows);
  return Response.json({
    staticCount: STATIC_QUESTIONS.length,
    dynamicCount: dynamicQs.length,
    totalCount: STATIC_QUESTIONS.length + dynamicQs.length,
    dynamicQuestions: dynamicQs,
    signedIn: Boolean(me),
    myScore: myScore
      ? {
          bestScore: myScore.bestScore,
          totalPts: myScore.totalPts,
          rounds: myScore.rounds,
          bestStreak: myScore.bestStreak,
        }
      : null,
    top: topRows.map((r) => ({
      userId: r.userId,
      name: r.user?.name || "عضو",
      photo: r.user?.photo || "",
      bestScore: r.bestScore,
      totalPts: r.totalPts,
      rounds: r.rounds,
      bestStreak: r.bestStreak,
    })),
  });
});

export const POST = guard(async (req) => {
  const me = await needUser();
  const b = await req.json();
  const count = Math.max(1, Math.min(120, Math.round(Number(b.count) || 8)));
  const streak = Math.max(0, Math.min(count, Math.round(Number(b.bestStreak) || 0)));
  // Server-side sanity clamp (max 140 pts per question with max streak bonus)
  const maxAllowed = count * 140;
  const rawScore = Math.max(0, Math.min(maxAllowed, Math.round(Number(b.score) || 0)));

  const prev = await db.quizScore.findUnique({ where: { userId: me.id } }).catch(() => null);
  const updated = prev
    ? await db.quizScore.update({
        where: { userId: me.id },
        data: {
          bestScore: Math.max(prev.bestScore, rawScore),
          totalPts: prev.totalPts + rawScore,
          rounds: prev.rounds + 1,
          bestStreak: Math.max(prev.bestStreak, streak),
        },
      })
    : await db.quizScore.create({
        data: {
          userId: me.id,
          bestScore: rawScore,
          totalPts: rawScore,
          rounds: 1,
          bestStreak: streak,
        },
      });

  return Response.json({
    ok: true,
    isNewBest: !prev || rawScore > prev.bestScore,
    stats: {
      bestScore: updated.bestScore,
      totalPts: updated.totalPts,
      rounds: updated.rounds,
      bestStreak: updated.bestStreak,
    },
  });
});
