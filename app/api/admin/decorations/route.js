import { db } from "@/lib/db";
import { needAdmin, guard } from "@/lib/auth";
import { FRAMES, BANNER_DECOS, PAID_FRAME_KEYS, PAID_BANNER_KEYS, PAID_BANNER_FX_KEYS, OWNER_ONLY_FRAME_KEYS, UNIQUE_FRAME_KEYS, UNIQUE_BANNER_KEYS, UNIQUE_BANNER_FX_KEYS } from "@/lib/themes";
import { BANNER_FX } from "@/lib/profile-meta.mjs";
import { notifyUser } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

const ALL_UNIQUE_KEYS = [
  ...UNIQUE_FRAME_KEYS,
  ...UNIQUE_BANNER_KEYS.map((k) => `banner:${k}`),
  ...UNIQUE_BANNER_FX_KEYS.map((k) => `bfx:${k}`),
];

function labelForKey(k) {
  if (k.startsWith("banner:")) return BANNER_DECOS[k.slice(7)]?.n || k;
  if (k.startsWith("bfx:")) return BANNER_FX.find((x) => x.key === k.slice(4))?.label || k;
  return FRAMES[k]?.n || k;
}

function isActiveRow(r, now = Date.now()) {
  return !r.expiresAt || new Date(r.expiresAt).getTime() > now;
}

export const GET = guard(async (req) => {
  await needAdmin();
  const sp = new URL(req.url).searchParams;
  const now = Date.now();

  if (sp.get("unique") === "1") {
    const rows = await db.userDecoration.findMany({
      where: { frameKey: { in: ALL_UNIQUE_KEYS } },
      include: { user: { select: { id: true, name: true } } },
    });
    const out = {};
    for (const r of rows) {
      if (!isActiveRow(r, now)) continue;
      out[r.frameKey] = {
        userId: r.userId,
        userName: r.user?.name || "عضو",
        expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
      };
    }
    return Response.json(out);
  }

  const userId = sp.get("userId") || "";
  const rows = await db.userDecoration.findMany({
    where: userId ? { userId } : {},
    orderBy: { createdAt: "desc" },
  });
  return Response.json(rows.filter((r) => isActiveRow(r, now)));
});

// Grant one or ALL paid frames for a custom duration (hours/days) or permanent
export const POST = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  const userId = String(b.userId || "").trim();
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!target) return Response.json({ error: "المستخدم غير موجود" }, { status: 404 });

  const rawKey = String(b.frameKey || "").trim();
  if (OWNER_ONLY_FRAME_KEYS.includes(rawKey)) {
    return Response.json({ error: "هذا الإطار مخصص للأدمن الرئيسي فقط ولا يمكن منحه لأي مستخدم." }, { status: 403 });
  }
  const allowedBannerGrantKeys = PAID_BANNER_KEYS.map((k) => `banner:${k}`);
  const allowedBannerFxGrantKeys = PAID_BANNER_FX_KEYS.map((k) => `bfx:${k}`);
  const requestedKeys =
    rawKey === "ALL"
      ? PAID_FRAME_KEYS
      : PAID_FRAME_KEYS.includes(rawKey) || allowedBannerGrantKeys.includes(rawKey) || allowedBannerFxGrantKeys.includes(rawKey)
      ? [rawKey]
      : [];
  if (!requestedKeys.length) return Response.json({ error: "اختر إطارًا صالحًا" }, { status: 400 });

  // Enforce 1-of-1 exclusivity for UNIQUE_FRAME_KEYS and UNIQUE_BANNER_KEYS (e.g. Toji banner)
  const now = Date.now();
  const uniqueRequested = requestedKeys.filter((k) => ALL_UNIQUE_KEYS.includes(k));
  const blockedUnique = [];
  if (uniqueRequested.length) {
    const existing = await db.userDecoration.findMany({
      where: { frameKey: { in: uniqueRequested } },
      include: { user: { select: { name: true } } },
    });
    for (const r of existing) {
      if (isActiveRow(r, now) && r.userId !== userId) {
        blockedUnique.push({ frameKey: r.frameKey, ownerName: r.user?.name || "عضو آخر" });
      }
    }
  }

  const blockedSet = new Set(blockedUnique.map((x) => x.frameKey));
  if (b.frameKey !== "ALL" && blockedUnique.length) {
    const x = blockedUnique[0];
    return Response.json(
      {
        error: `العنصر الحصري (1/1) «${labelForKey(x.frameKey)}» مملوك حاليًا لـ «${x.ownerName}» — اسحبه أولًا لإعطائه لشخص آخر.`,
      },
      { status: 409 }
    );
  }

  const keys = requestedKeys.filter((k) => !blockedSet.has(k));
  if (!keys.length) {
    return Response.json({ error: "لا توجد إطارات متاحة للمنح" }, { status: 409 });
  }

  const permanent = Boolean(b.permanent);
  let expiresAt = null;
  let durationLabel = "دائم (مدى الحياة)";

  if (!permanent) {
    const unit = b.unit === "hours" ? "hours" : "days";
    const amount = Math.max(1, Math.min(unit === "hours" ? 720 : 3650, Math.round(Number(b.amount) || 0)));
    if (!amount) return Response.json({ error: "حدد مدة صحيحة" }, { status: 400 });
    const ms = unit === "hours" ? amount * 3600e3 : amount * 86400e3;
    expiresAt = new Date(Date.now() + ms);
    durationLabel = unit === "hours" ? `${amount} ساعة` : `${amount} يوم`;
  }

  await Promise.all(
    keys.map((frameKey) =>
      db.userDecoration.upsert({
        where: { userId_frameKey: { userId, frameKey } },
        create: { userId, frameKey, expiresAt, grantedBy: me.name || me.email || "Admin" },
        update: { expiresAt, grantedBy: me.name || me.email || "Admin" },
      })
    )
  );

  // Auto-equip when granting a single frame or banner so it appears immediately on the user's profile
  if (keys.length === 1) {
    const single = keys[0];
    if (single.startsWith("banner:")) {
      await db.user.update({ where: { id: userId }, data: { bannerDeco: single.slice(7) } }).catch(() => {});
    } else {
      await db.user.update({ where: { id: userId }, data: { frameStyle: single } }).catch(() => {});
    }
  }

  const label =
    keys.length > 1
      ? `مجموعة الإطارات الحصرية (${keys.length} إطار)`
      : keys[0].startsWith("banner:")
      ? BANNER_DECOS[keys[0].slice(7)]?.n || keys[0]
      : FRAMES[keys[0]]?.n || keys[0];

  await Promise.all([
    notifyUser({
      userId,
      title: `🎁 تم فتح إطار: ${label}`,
      body: permanent
        ? "تم تفعيل الإطار لك بشكل دائم على حسابك! جرّبه الآن من البروفايل."
        : `تم إعطاؤك الإطار للتجربة لمدة ${durationLabel}. افتح بروفايلك لتطبيقه قبل انتهاء المدة!`,
      link: "/profile",
      kind: "deco_gift",
    }),
    logActivity({
      user: me,
      action: "update",
      entityType: "user",
      entityId: userId,
      title: `إطار لـ ${target.name}`,
      details: `${label} • ${durationLabel}`,
    }),
  ]);

  return Response.json({
    ok: true,
    count: keys.length,
    expiresAt,
    durationLabel,
    skipped: blockedUnique.map((x) => `${FRAMES[x.frameKey]?.n || x.frameKey} (مملوك لـ ${x.ownerName})`),
  });
});

// Revoke one or ALL granted paid frames from a user
export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const url = new URL(req.url);
  const userId = url.searchParams.get("userId") || "";
  const frameKey = url.searchParams.get("frameKey") || "";
  if (!userId) return Response.json({ error: "معرّف المستخدم مفقود" }, { status: 400 });

  if (frameKey === "ALL") {
    await db.userDecoration.deleteMany({ where: { userId } });
  } else if (frameKey) {
    await db.userDecoration.deleteMany({ where: { userId, frameKey } });
  } else {
    return Response.json({ error: "حدد الإطار" }, { status: 400 });
  }

  // If the user is currently wearing a revoked frame or banner, reset cleanly to default
  const u = await db.user.findUnique({ where: { id: userId }, select: { frameStyle: true, bannerDeco: true, name: true } });
  const reset = {};
  if (u && (frameKey === "ALL" ? PAID_FRAME_KEYS.includes(u.frameStyle) : u.frameStyle === frameKey)) {
    reset.frameStyle = "default";
  }
  if (
    u &&
    u.bannerDeco &&
    (frameKey === "ALL"
      ? PAID_BANNER_KEYS.includes(u.bannerDeco)
      : frameKey === `banner:${u.bannerDeco}`)
  ) {
    reset.bannerDeco = "";
  }
  if (Object.keys(reset).length) {
    await db.user.update({ where: { id: userId }, data: reset });
  }

  await logActivity({
    user: me,
    action: "delete",
    entityType: "user",
    entityId: userId,
    title: `سحب إطار من ${u?.name || userId}`,
    details: frameKey === "ALL" ? "جميع الإطارات المدفوعة" : FRAMES[frameKey]?.n || frameKey,
  });

  return Response.json({ ok: true });
});
