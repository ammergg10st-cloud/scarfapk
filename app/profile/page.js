import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, isStaff, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks } from "@/lib/perks.mjs";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function Profile() {
  const u = await getUser();
  if (!u) redirect("/login");
  const info = permissionsFor(u);
  const tier = tierOf(u);
  const perks = profilePerks(u, tier);
  const staff = isStaff(u) || isAdmin(u);

  const initialWorks = await db.work
    .findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { likes: true, comments: true } } },
    })
    .catch(() => []);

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
        frameStyle: u.frameStyle || "default",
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
      initialWorks={JSON.parse(JSON.stringify(initialWorks))}
    />
  );
}
