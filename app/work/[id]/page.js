import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, can, tierOf } from "@/lib/auth";
import WorkDetailClient from "@/components/WorkDetailClient";
import PosterBackdrop from "@/components/PosterBackdrop";

export const dynamic = "force-dynamic";

export default async function WorkPage({ params }) {
  const me = await getUser();
  const canMod = can(me, "comments:moderate") || isAdmin(me);

  const work = await db.work.findUnique({
    where: { id: params.id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          photo: true,
          role: true,
          adminTitle: true,
          tier: true,
          premiumUntil: true,
        },
      },
      _count: { select: { likes: true } },
      comments: {
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          user: {
            select: { id: true, name: true, photo: true, role: true, tier: true, premiumUntil: true },
          },
        },
      },
    },
  });

  if (!work || (work.hidden && !canMod && me?.id !== work.userId)) notFound();

  const likedRow = me
    ? await db.workLike.findUnique({ where: { userId_workId: { userId: me.id, workId: work.id } } }).catch(() => null)
    : null;

  const ownerTier = tierOf(work.user);
  const initialComments = work.comments.map((c) => ({
    id: c.id,
    text: c.text,
    createdAt: c.createdAt.toISOString(),
    userId: c.userId,
    user: {
      id: c.user.id,
      name: c.user.name,
      photo: c.user.photo,
      role: c.user.role,
      tier: tierOf(c.user),
    },
  }));

  return (
    <div style={{ maxWidth: 880, margin: "8px auto" }}>
      {work.image && <PosterBackdrop src={work.image} />}
      <div className="row" style={{ marginTop: 0 }}>
        <Link href="/members?tab=works" className="btn g s">← كل أعمال الأعضاء</Link>
        <Link href={`/u/${work.user.id}`} className="btn g s">👤 بروفايل {work.user.name}</Link>
        {me?.id === work.userId && <Link href="/profile" className="btn c s">✏ تعديل العمل</Link>}
      </div>

      <div className="box">
        <div className="row" style={{ margin: "0 0 8px", justifyContent: "space-between", flexWrap: "wrap" }}>
          <div className="row" style={{ margin: 0, gap: 8 }}>
            <span className="tag ok">{work.kind}</span>
            {work.hidden && <span className="tag bad">مخفي</span>}
            <span className="hint" style={{ fontSize: 12 }}>
              {new Date(work.createdAt).toLocaleDateString("ar-EG")}
            </span>
          </div>
          <Link href={`/u/${work.user.id}`} className="row" style={{ margin: 0, gap: 8 }}>
            <span className="av" style={{ width: 32, height: 32, fontSize: 13, marginInlineStart: 0 }}>
              {work.user.photo ? <img src={work.user.photo} alt="" /> : (work.user.name || "S")[0].toUpperCase()}
            </span>
            <b style={{ color: "var(--cyan)", fontSize: 14 }}>
              {work.user.name} {ownerTier ? "👑" : ""}
            </b>
          </Link>
        </div>

        <h1 style={{ margin: "4px 0 8px", fontSize: 24 }}>{work.title}</h1>
        {work.description && <p style={{ margin: 0, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{work.description}</p>}
      </div>

      <WorkDetailClient
        work={{
          id: work.id,
          title: work.title,
          image: work.image,
          link: work.link,
          userId: work.userId,
          mediaUrl: work.mediaUrl || "",
          mediaMime: work.mediaMime || "",
          mediaName: work.mediaName || "",
          sizeBytes: work.sizeBytes || 0,
        }}
        initialLiked={!!likedRow}
        initialLikeCount={work._count.likes}
        initialComments={initialComments}
        me={me ? { id: me.id, canMod } : null}
      />
    </div>
  );
}
