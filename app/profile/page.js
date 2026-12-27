import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, isStaff, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks, activePaidKeys } from "@/lib/perks.mjs";
import { UNIQUE_FRAME_KEYS, UNIQUE_BANNER_KEYS, UNIQUE_BANNER_FX_KEYS, PAID_BANNER_FX_KEYS, BANNER_DECOS } from "@/lib/themes";
import { computeLevel, parseProfileMeta } from "@/lib/profile-meta.mjs";
import { computeBadges } from "@/lib/badges.mjs";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function Profile() {
  const u = await getUser();
  if (!u) redirect("/login");
  const info = permissionsFor(u);
  const tier = tierOf(u);
  const perks = profilePerks(u, tier);
  const staff = isStaff(u) || isAdmin(u);

  const allUniqueDbKeys = [
    ...UNIQUE_FRAME_KEYS,
    ...UNIQUE_BANNER_KEYS.map((k) => `banner:${k}`),
    ...UNIQUE_BANNER_FX_KEYS.map((k) => `bfx:${k}`),
  ];
  const pendingUniqueFilters = [
    ...UNIQUE_FRAME_KEYS.map((k) => ({ kind: "decoration", ref: { startsWith: `DECO:${k}|` } })),
    ...UNIQUE_BANNER_KEYS.map((k) => ({ kind: "banner_deco", ref: { startsWith: `BDECO:${k}|` } })),
    ...UNIQUE_BANNER_FX_KEYS.map((k) => ({ kind: "banner_fx", ref: { startsWith: `BFX:${k}|` } })),
  ];

  const [initialWorks, decoRows, uniqueRows, pendingUniquePays, animeOptions, trackOptions, userCounts, quizRow] = await Promise.all([
    db.work
      .findMany({
        where: { userId: u.id },
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { likes: true, comments: true } } },
      })
      .catch(() => []),
    db.userDecoration
      .findMany({
        where: { userId: u.id },
        select: { frameKey: true, expiresAt: true },
      })
      .catch(() => []),
    allUniqueDbKeys.length
      ? db.userDecoration
          .findMany({
            where: { frameKey: { in: allUniqueDbKeys } },
            select: { frameKey: true, userId: true, expiresAt: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
    pendingUniqueFilters.length
      ? db.payment
          .findMany({
            where: {
              status: "pending",
              OR: pendingUniqueFilters,
            },
            select: { userId: true, kind: true, ref: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
    db.anime
      .findMany({
        where: { hidden: false },
        orderBy: { title: "asc" },
        select: { id: true, title: true },
        take: 150,
      })
      .catch(() => []),
    db.track
      .findMany({
        where: { hidden: false },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, artist: true },
        take: 100,
      })
      .catch(() => []),
    db.user
      .findUnique({
        where: { id: u.id },
        select: { _count: { select: { comments: true, favorites: true } } },
      })
      .catch(() => null),
    db.quizScore
      .findUnique({ where: { userId: u.id }, select: { totalPts: true } })
      .catch(() => null),
  ]);

  const nowTs = Date.now();
  const takenUnique = {};
  for (const r of uniqueRows) {
    if (r.expiresAt && new Date(r.expiresAt).getTime() <= nowTs) continue;
    takenUnique[r.frameKey] = {
      taken: true,
      byMe: r.userId === u.id,
      pending: false,
      pendingByMe: false,
      expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    };
  }
  for (const p of pendingUniquePays) {
    const isBanner = p.kind === "banner_deco";
    const isBfx = p.kind === "banner_fx";
    const re = isBfx ? /^BFX:([a-z0-9_]+)\|/i : isBanner ? /^BDECO:([a-z0-9_]+)\|/i : /^DECO:([a-z0-9_]+)\|/i;
    const m = String(p.ref || "").match(re);
    if (!m) continue;
    const fk = isBfx ? `bfx:${m[1]}` : isBanner ? `banner:${m[1]}` : m[1];
    if (takenUnique[fk]?.taken) continue;
    takenUnique[fk] = {
      taken: false,
      byMe: false,
      pending: true,
      pendingByMe: p.userId === u.id,
      expiresAt: null,
    };
  }

  const activeDecos = decoRows
    .filter((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > nowTs)
    .map((r) => ({ frameKey: r.frameKey, expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null }));
  const ownedPaidKeys = activePaidKeys(decoRows);
  const ownedBannerKeys = activeDecos
    .filter((r) => r.frameKey.startsWith("banner:"))
    .map((r) => r.frameKey.slice(7));
  const safeFrame = isAdmin(u) || perks.frames.includes(u.frameStyle) || ownedPaidKeys.includes(u.frameStyle)
    ? u.frameStyle || "default"
    : "default";
  const bMeta = u.bannerDeco ? BANNER_DECOS[u.bannerDeco] : null;
  const safeBannerDeco =
    !bMeta || isAdmin(u) || (!bMeta.ownerOnly && (!bMeta.paid || ownedBannerKeys.includes(u.bannerDeco)))
      ? u.bannerDeco || ""
      : "";

  let stats = null;
  if (staff) {
    const [anime, episodes, manga, users, pendingPay] = await Promise.all([
      db.anime.count(),
      db.episode.count(),
      db.manga.count().catch(() => 0),
      db.user.count(),
      isAdmin(u) ? db.payment.count({ where: { status: "pending" } }) : Promise.resolve(0),
    ]);
    stats = { anime, episodes, manga, users, pendingPay };
  }

  const totalLikes = initialWorks.reduce((acc, w) => acc + (w._count?.likes || 0), 0);
  const activeSet = new Set(activeDecos.map((d) => d.frameKey));
  const hasUniqueOne = activeSet.has("jjk_toji") || activeSet.has("banner:jjk_toji_banner") || activeSet.has("bfx:toji_curse");
  const levelInfo = computeLevel({
    worksCount: initialWorks.length,
    likesCount: totalLikes,
    commentsCount: userCounts?._count?.comments || 0,
    favsCount: userCounts?._count?.favorites || 0,
    quizPts: quizRow?.totalPts || 0,
    ownedDecos: ownedPaidKeys.length + ownedBannerKeys.length,
    createdAt: u.createdAt,
  });
  const badges = computeBadges({
    isAdmin: isAdmin(u),
    isStaff: isStaff(u),
    tier,
    worksCount: initialWorks.length,
    likesCount: totalLikes,
    commentsCount: userCounts?._count?.comments || 0,
    favsCount: userCounts?._count?.favorites || 0,
    ownedPaidCount: ownedPaidKeys.length + ownedBannerKeys.length,
    hasUniqueOne,
    createdAt: u.createdAt,
  });
  const rawMeta = parseProfileMeta(u.profileMeta);
  const ownedBfxKeys = activeDecos
    .filter((r) => r.frameKey.startsWith("bfx:"))
    .map((r) => r.frameKey.slice(4));
  const profileMeta =
    rawMeta.bannerFx && PAID_BANNER_FX_KEYS.includes(rawMeta.bannerFx) && !isAdmin(u) && !ownedBfxKeys.includes(rawMeta.bannerFx)
      ? { ...rawMeta, bannerFx: "none" }
      : rawMeta;

  return (
    <ProfileForm
      user={{
        id: u.id,
        name: u.name,
        email: u.email,
        bio: u.bio,
        photo: u.photo,
        banner: u.banner || "",
        bannerDeco: safeBannerDeco,
        adminTitle: u.adminTitle || "",
        statusText: u.statusText || "",
        social: u.social || "",
        frameStyle: safeFrame,
        theme: u.theme,
        emailAlerts: u.emailAlerts !== false,
        emailVerified: u.emailVerified !== false,
        createdAt: u.createdAt ? u.createdAt.toISOString() : "",
        premiumUntil: u.premiumUntil ? u.premiumUntil.toISOString() : "",
      }}
      tier={tier}
      roleInfo={info}
      perks={perks}
      stats={stats}
      activeDecorations={activeDecos}
      takenUnique={takenUnique}
      profileMeta={profileMeta}
      levelInfo={levelInfo}
      badges={badges}
      animeOptions={animeOptions}
      trackOptions={trackOptions}
      payNumber={process.env.PAY_NUMBER || "01556582484"}
      initialWorks={JSON.parse(JSON.stringify(initialWorks))}
    />
  );
}
