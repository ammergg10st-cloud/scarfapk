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

  const [
    logs,
    allCreate,
    workLikes,
    works,
    favorites,
    ratings,
    animeComments,
    workComments,
    trackSaves,
    trackComments,
    albumSaves,
    requests,
    requestVotes,
  ] = await Promise.all([
    db.activityLog
      .findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 150,
      })
      .catch(() => []),
    db.activityLog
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
      .catch(() => []),
    db.workLike
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 60,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          work: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.work
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          _count: { select: { likes: true, comments: true } },
        },
      })
      .catch(() => []),
    db.favorite
      .findMany({
        take: 60,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          anime: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.rating
      .findMany({
        take: 60,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          anime: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.comment
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          anime: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.workComment
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          work: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.trackSave
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          track: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.trackComment
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          track: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.albumSave
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          album: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
    db.animeRequest
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          _count: { select: { votes: true } },
        },
      })
      .catch(() => []),
    db.animeRequestVote
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          request: { select: { id: true, title: true } },
        },
      })
      .catch(() => []),
  ]);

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

  const interactions = [];
  for (const r of workLikes) {
    interactions.push({
      id: `wl-${r.userId}-${r.workId}`,
      kind: "work_like",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "أعجب بعمل",
      targetTitle: r.work?.title || "عمل",
      targetHref: `/work/${r.workId}`,
      detail: "",
      createdAt: r.createdAt,
    });
  }
  for (const r of works) {
    interactions.push({
      id: `w-${r.id}`,
      kind: "work",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: `نشر عمل (${r.kind})`,
      targetTitle: r.title,
      targetHref: `/work/${r.id}`,
      detail: `❤️ ${r._count?.likes || 0} • 💬 ${r._count?.comments || 0}`,
      createdAt: r.createdAt,
    });
  }
  for (const r of favorites) {
    interactions.push({
      id: `fav-${r.userId}-${r.animeId}`,
      kind: "anime_fav",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "أضاف للمفضلة",
      targetTitle: r.anime?.title || "أنمي",
      targetHref: `/anime/${r.animeId}`,
      detail: "",
      createdAt: null,
    });
  }
  for (const r of ratings) {
    interactions.push({
      id: `rat-${r.userId}-${r.animeId}`,
      kind: "anime_rating",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "قيّم أنمي",
      targetTitle: r.anime?.title || "أنمي",
      targetHref: `/anime/${r.animeId}`,
      detail: `${"★".repeat(Math.max(1, Math.min(5, r.value)))} (${r.value}/5)`,
      createdAt: null,
    });
  }
  for (const r of animeComments) {
    interactions.push({
      id: `ac-${r.id}`,
      kind: "comment",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "علّق على أنمي",
      targetTitle: r.anime?.title || "أنمي",
      targetHref: `/anime/${r.animeId}`,
      detail: r.text.slice(0, 80),
      createdAt: r.createdAt,
    });
  }
  for (const r of workComments) {
    interactions.push({
      id: `wc-${r.id}`,
      kind: "comment",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "علّق على عمل",
      targetTitle: r.work?.title || "عمل",
      targetHref: `/work/${r.workId}#comments`,
      detail: r.text.slice(0, 80),
      createdAt: r.createdAt,
    });
  }
  for (const r of trackSaves) {
    interactions.push({
      id: `ts-${r.userId}-${r.trackId}`,
      kind: "track_save",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "حفظ / أعجب بأغنية",
      targetTitle: r.track?.title || "أغنية",
      targetHref: `/music/${r.trackId}`,
      detail: "",
      createdAt: r.createdAt,
    });
  }
  for (const r of trackComments) {
    interactions.push({
      id: `tc-${r.id}`,
      kind: "comment",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "علّق على أغنية",
      targetTitle: r.track?.title || "أغنية",
      targetHref: `/music/${r.trackId}`,
      detail: r.text.slice(0, 80),
      createdAt: r.createdAt,
    });
  }
  for (const r of albumSaves) {
    interactions.push({
      id: `as-${r.userId}-${r.albumId}`,
      kind: "album_save",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "حفظ ألبوم",
      targetTitle: r.album?.title || "ألبوم",
      targetHref: `/music/album/${r.albumId}`,
      detail: "",
      createdAt: r.createdAt,
    });
  }
  for (const r of requests) {
    interactions.push({
      id: `req-${r.id}`,
      kind: "request",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "اقترح أنمي للدبلجة",
      targetTitle: r.title,
      targetHref: "/requests",
      detail: `▲ ${r._count?.votes || 0} صوت`,
      createdAt: r.createdAt,
    });
  }
  for (const r of requestVotes) {
    interactions.push({
      id: `rv-${r.userId}-${r.requestId}`,
      kind: "request_vote",
      userId: r.user?.id || r.userId,
      userName: r.user?.name || "عضو",
      userPhoto: r.user?.photo || "",
      label: "صوّت لطلب دبلجة",
      targetTitle: r.request?.title || "طلب",
      targetHref: "/requests",
      detail: "",
      createdAt: r.createdAt,
    });
  }

  interactions.sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });

  const summary = [...byActorMap.values()].sort((a, b) => b.total - a.total);
  return Response.json({ logs, summary, interactions: interactions.slice(0, 220) });
});
