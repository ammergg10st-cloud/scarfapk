import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, isStaff, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks, activePaidKeys } from "@/lib/perks.mjs";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function Profile() {
  const u = await getUser();
  if (!u) redirect("/login");
  const info = permissionsFor(u);
  const tier = tierOf(u);
  const perks = profilePerks(u, tier);
  const staff = isStaff(u) || isAdmin(u);

  const [initialWorks, decoRows] = await Promise.all([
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
  ]);

  const nowTs = Date.now();
  const activeDecos = decoRows
    .filter((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > nowTs)
    .map((r) => ({ frameKey: r.frameKey, expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null }));
  const ownedPaidKeys = activePaidKeys(decoRows);
  const safeFrame = isAdmin(u) || perks.frames.includes(u.frameStyle) || ownedPaidKeys.includes(u.frameStyle)
    ? u.frameStyle || "default"
    : "default";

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
      payNumber={process.env.PAY_NUMBER || "01556582484"}
      initialWorks={JSON.parse(JSON.stringify(initialWorks))}
    />
  );
}
