import { db } from "@/lib/db";
import { needAdmin, needPerm, isAdmin, effectiveRole, isAllowedAdminEmail, ROLES, guard } from "@/lib/auth";
import { ASSIGNABLE_ROLES } from "@/lib/roles.mjs";
import { checkAndExpirePremium, notifyAdmins, notifyUser } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

const TIER_NAMES = {
  1: "Lite",
  2: "Plus",
  3: "Max",
  4: "Annual VIP",
};

export const GET = guard(async () => {
  await needPerm("users:view");
  await checkAndExpirePremium();
  const rows = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      banned: true,
      banReason: true,
      tier: true,
      premiumUntil: true,
    },
  });
  return Response.json(
    rows.map((u) => ({
      ...u,
      role: effectiveRole(u),
      isLockedAdmin: isAllowedAdminEmail(u.email),
    }))
  );
});

export const PATCH = guard(async (req) => {
  const me = await needPerm("users:ban");
  const superAdmin = isAdmin(me);
  const b = await req.json();
  const u = await db.user.findUnique({ where: { id: b.id } });
  if (!u) return Response.json({ error: "غير موجود" }, { status: 404 });

  const targetRole = effectiveRole(u);
  const targetIsSuper = targetRole === ROLES.ADMIN || isAllowedAdminEmail(u.email);
  const d = {};

  // Only Super Admin can manage staff or super admin accounts
  if (!superAdmin && targetRole !== ROLES.USER) {
    return Response.json({ error: "الأدمن المساعد يمكنه إدارة الأعضاء العاديين فقط" }, { status: 403 });
  }

  // Ban / unban (never allow banning a super admin)
  if ("banned" in b) {
    if (u.id === me.id || targetIsSuper) {
      return Response.json({ error: "لا يمكن حظر الأدمن الرئيسي" }, { status: 403 });
    }
    d.banned = !!b.banned;
    d.banReason = b.banReason || "";
  }

  // Role changes: Super Admin ONLY, and ADMIN cannot be granted to non-ADMIN_EMAIL accounts
  if ("role" in b) {
    if (!superAdmin) return Response.json({ error: "تغيير الرتب للأدمن الرئيسي فقط" }, { status: 403 });
    if (targetIsSuper) return Response.json({ error: "لا يمكن تغيير رتبة الأدمن الرئيسي" }, { status: 403 });
    const nextRole = String(b.role || "");
    if (!ASSIGNABLE_ROLES.includes(nextRole)) {
      return Response.json({ error: "رتبة غير مسموحة — الأدمن الرئيسي محصور بالإيميل المحدد فقط" }, { status: 403 });
    }
    d.role = nextRole;
  }

  // Premium changes: Super Admin ONLY
  if (b.days) {
    if (!superAdmin) return Response.json({ error: "إدارة Premium للأدمن الرئيسي فقط" }, { status: 403 });
    const days = Math.max(1, Math.min(3650, Math.round(Number(b.days) || 0)));
    if (!days) return Response.json({ error: "عدد أيام غير صحيح" }, { status: 400 });
    const base = u.premiumUntil && u.premiumUntil > new Date() ? u.premiumUntil : new Date();
    d.premiumUntil = new Date(+base + days * 864e5);
    const reqTier = Number(b.tier);
    d.tier = reqTier >= 1 && reqTier <= 4 ? Math.round(reqTier) : u.tier || 1;
  }
  if (b.clearPremium) {
    if (!superAdmin) return Response.json({ error: "إدارة Premium للأدمن الرئيسي فقط" }, { status: 403 });
    d.tier = 0;
    d.premiumUntil = null;
  }

  if (!Object.keys(d).length) return Response.json({ error: "لا توجد تغييرات" }, { status: 400 });
  const updated = await db.user.update({
    where: { id: b.id },
    data: d,
    select: { id: true, email: true, name: true, role: true, banned: true, banReason: true, tier: true, premiumUntil: true },
  });

  if (b.clearPremium && (u.tier > 0 || u.premiumUntil)) {
    const oldPlan = TIER_NAMES[u.tier] || "Premium";
    await Promise.all([
      notifyUser({
        userId: u.id,
        title: `تم إلغاء اشتراكك في ${oldPlan}`,
        body: "تم إزالة باقتك من Scarf Premium. يمكنك إعادة الاشتراك في أي وقت لفتح التحميل وإزالة الإعلانات.",
        link: "/premium",
        kind: "sub_removed",
      }),
      notifyAdmins({
        title: `تم إزالة اشتراك: ${u.name}`,
        body: `تم إلغاء باقة ${oldPlan} للمستخدم ${u.name} (${u.email}) بواسطة ${me.name}.`,
        link: "/admin?tab=users",
        kind: "sub_admin",
      }),
      logActivity({
        user: me,
        action: "update",
        entityType: "user",
        entityId: u.id,
        title: u.name,
        details: `إلغاء اشتراك ${oldPlan}`,
      }),
    ]);
  }

  return Response.json(updated);
});

export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  if (id === me.id) return Response.json({ error: "لا يمكن حذف نفسك" }, { status: 400 });
  const u = await db.user.findUnique({ where: { id } });
  if (!u) return Response.json({ ok: true });
  if (isAllowedAdminEmail(u.email)) return Response.json({ error: "لا يمكن حذف الأدمن الرئيسي" }, { status: 403 });
  await db.user.delete({ where: { id } });
  return Response.json({ ok: true });
});
