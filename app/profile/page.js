import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, isStaff, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks, activePaidKeys } from "@/lib/perks.mjs";
import { UNIQUE_FRAME_KEYS, BANNER_DECOS } from "@/lib/themes";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function Profile() {
  const u = await getUser();
  if (!u) redirect("/login");
  const info = permissionsFor(u);
  const tier = tierOf(u);
  const perks = profilePerks(u, tier);
  const staff = isStaff(u) || isAdmin(u);

  const [initialWorks, decoRows, uniqueRows, pendingUniquePays] = await Promise.all([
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
    db.userDecoration
      .findMany({
        where: { frameKey: { in: UNIQUE_FRAME_KEYS } },
        select: { frameKey: true, userId: true, expiresAt: true },
      })
      .catch(() => []),
    db.payment
      .findMany({
        where: {
          kind: "decoration",
          status: "pending",
          OR: UNIQUE_FRAME_KEYS.map((k) => ({ ref: { startsWith: `DECO:${k}|` } })),
        },
        select: { userId: true, ref: true },
      })
      .catch(() => []),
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
    const m = String(p.ref || "").match(/^DECO:([a-z0-9_]+)\|/i);
    if (!m) continue;
    const fk = m[1];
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
      payNumber={process.env.PAY_NUMBER || "01556582484"}
      initialWorks={JSON.parse(JSON.stringify(initialWorks))}
    />
  );
}
