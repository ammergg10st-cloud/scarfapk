import Link from "next/link";
import { db } from "@/lib/db";
import { getUser, isAdmin, can, tierOf } from "@/lib/auth";
import RequestsBoard from "@/components/RequestsBoard";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const me = await getUser();
  const canManage = isAdmin(me) || can(me, "anime:edit");

  const rows = await db.animeRequest
    .findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, photo: true, tier: true, premiumUntil: true } },
        _count: { select: { votes: true } },
        ...(me ? { votes: { where: { userId: me.id }, select: { userId: true } } } : {}),
      },
    })
    .catch(() => []);

  const initialItems = rows
    .map((r) => ({
      id: r.id,
      title: r.title,
      genre: r.genre,
      note: r.note,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      voteCount: r._count?.votes || 0,
      voted: Array.isArray(r.votes) ? r.votes.length > 0 : false,
      userId: r.userId,
      user: {
        id: r.user?.id || r.userId,
        name: r.user?.name || "عضو",
        photo: r.user?.photo || "",
        tier: tierOf(r.user),
      },
    }))
    .sort((a, b) => b.voteCount - a.voteCount || new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <div style={{ maxWidth: 860, margin: "8px auto" }}>
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>🗳️ طلبات وتصويت الدبلجة</h1>
          <span className="hint">اقترح الأنمي اللي نفسك يتدبلج وصوّت للاقتراحات عشان نبدأ بأكثرهم طلبًا!</span>
        </div>
        <Link href="/" className="btn g s">← الرئيسية</Link>
      </div>
      <RequestsBoard
        initialItems={initialItems}
        me={me ? { id: me.id, name: me.name } : null}
        canManage={canManage}
      />
    </div>
  );
}
