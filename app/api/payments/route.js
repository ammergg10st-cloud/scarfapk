import { db } from "@/lib/db";
import { needUser, needAdmin, guard } from "@/lib/auth";
import { FRAMES, BANNER_DECOS, PAID_FRAME_KEYS, PAID_BANNER_KEYS, PAID_BANNER_FX_KEYS, OWNER_ONLY_FRAME_KEYS, OWNER_ONLY_BANNER_KEYS, PAID_FRAME_PRICE, UNIQUE_FRAME_KEYS, UNIQUE_BANNER_KEYS, UNIQUE_BANNER_FX_KEYS } from "@/lib/themes";
import { BANNER_FX } from "@/lib/profile-meta.mjs";
import { notifyAdmins, notifyUser } from "@/lib/notify";

const PLAN_CONFIG = {
  15: { tier: 1, days: 15, label: "Lite" },
  25: { tier: 2, days: 30, label: "Plus" },
  35: { tier: 3, days: 30, label: "Max" },
  250: { tier: 4, days: 365, label: "Annual VIP" },
};

// Keep old amounts mapped so previously submitted pending orders can still be approved safely
const LEGACY_PLAN_CONFIG = {
  10: { tier: 1, days: 15, label: "Lite" },
  20: { tier: 2, days: 30, label: "Plus" },
  30: { tier: 3, days: 30, label: "Max" },
};

function parseDecoRef(ref = "") {
  const m = String(ref || "").match(/^DECO:([a-z0-9_]+)\|(.*)$/i);
  if (!m) return null;
  return { frameKey: m[1], ref: m[2] };
}

function cleanReceipt(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const r2Base = process.env.R2_PUBLIC_URL || "";
  if (r2Base && s.startsWith(r2Base)) return s;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(s) && s.length <= 450_000) return s;
  return "";
}

const CHARITY_MSG = "❤️ جزء من هذا المبلغ يذهب تلقائيًا لأعمال خيرية — جزاك الله خيرًا!";

export const POST = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const isDonation = b.kind === "donation";
  const phone = String(b.phone || "").replace(/[\s+\-]/g, "");
  if (isDonation) {
    if (phone && !/^\d{10,13}$/.test(phone)) {
      return Response.json({ error: "رقم الهاتف غير صحيح" }, { status: 400 });
    }
  } else {
    if (!/^\d{11,12}$/.test(phone)) return Response.json({ error: "رقم الهاتف لازم يكون 11 أو 12 رقم" }, { status: 400 });
    if (!b.ref?.trim()) return Response.json({ error: "اكتب رقم العملية" }, { status: 400 });
  }
  const receipt = cleanReceipt(b.receipt);

  if (b.kind === "banner_fx") {
    const fxKey = String(b.fxKey || "").trim();
    if (!PAID_BANNER_FX_KEYS.includes(fxKey)) {
      return Response.json({ error: "حركة بانر غير صالحة" }, { status: 400 });
    }
    const fxMeta = BANNER_FX.find((x) => x.key === fxKey);
    const fxLabel = fxMeta?.label || fxKey;
    const dbKey = `bfx:${fxKey}`;
    if (UNIQUE_BANNER_FX_KEYS.includes(fxKey)) {
      const now = Date.now();
      const [owners, pendingOrders] = await Promise.all([
        db.userDecoration.findMany({ where: { frameKey: dbKey }, select: { userId: true, expiresAt: true } }),
        db.payment.findMany({
          where: { kind: "banner_fx", status: "pending", ref: { startsWith: `BFX:${fxKey}|` } },
          select: { userId: true },
        }),
      ]);
      const activeOwner = owners.find((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > now);
      if (activeOwner) {
        return Response.json(
          {
            error:
              activeOwner.userId === u.id
                ? "أنت تمتلك هذا المؤثر الحصري (1/1) بالفعل!"
                : "هذا المؤثر حصري لشخص واحد فقط (1/1) وتم امتلاكه بالفعل!",
          },
          { status: 409 }
        );
      }
      if (pendingOrders.length) {
        return Response.json(
          {
            error: pendingOrders.some((x) => x.userId === u.id)
              ? "لديك طلب شراء قيد المراجعة لهذا المؤثر بالفعل."
              : "هذا المؤثر الحصري (1/1) محجوز حاليًا بطلب شراء قيد المراجعة!",
          },
          { status: 409 }
        );
      }
    }
    const cleanRef = b.ref.trim().slice(0, 40);
    const p = await db.payment.create({
      data: {
        userId: u.id,
        kind: "banner_fx",
        plan: PAID_FRAME_PRICE,
        amount: PAID_FRAME_PRICE,
        phone,
        ref: `BFX:${fxKey}|${cleanRef}`,
        receipt,
      },
    });
    await notifyAdmins({
      title: `⛓️ طلب شراء مؤثر بانر: ${fxLabel}`,
      body: `${u.name} (${u.email}) — ${PAID_FRAME_PRICE} ج.م • عملية: ${cleanRef}${receipt ? " • مرفق إيصال" : ""}`,
      link: "/admin?tab=pay",
      kind: "sub_admin",
    });
    return Response.json({ ok: true, id: p.id, charity: true, message: CHARITY_MSG });
  }

  if (b.kind === "banner_deco") {
    const bannerKey = String(b.bannerKey || "").trim();
    if (OWNER_ONLY_BANNER_KEYS.includes(bannerKey)) {
      return Response.json({ error: "هذا البانر مخصص للمالك/الأدمن الرئيسي فقط ولا يمكن شراؤه!" }, { status: 403 });
    }
    if (!PAID_BANNER_KEYS.includes(bannerKey)) {
      return Response.json({ error: "زينة بانر غير صالحة" }, { status: 400 });
    }
    if (UNIQUE_BANNER_KEYS.includes(bannerKey)) {
      const now = Date.now();
      const dbKey = `banner:${bannerKey}`;
      const [owners, pendingOrders] = await Promise.all([
        db.userDecoration.findMany({ where: { frameKey: dbKey }, select: { userId: true, expiresAt: true } }),
        db.payment.findMany({
          where: { kind: "banner_deco", status: "pending", ref: { startsWith: `BDECO:${bannerKey}|` } },
          select: { userId: true },
        }),
      ]);
      const activeOwner = owners.find((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > now);
      if (activeOwner) {
        return Response.json(
          {
            error:
              activeOwner.userId === u.id
                ? "أنت تمتلك هذا البانر الحصري (1/1) بالفعل!"
                : "هذا البانر حصري لشخص واحد فقط (1/1) وتم امتلاكه بالفعل!",
          },
          { status: 409 }
        );
      }
      if (pendingOrders.length) {
        return Response.json(
          {
            error: pendingOrders.some((x) => x.userId === u.id)
              ? "لديك طلب شراء قيد المراجعة لهذا البانر بالفعل."
              : "هذا البانر الحصري (1/1) محجوز حاليًا بطلب شراء قيد المراجعة!",
          },
          { status: 409 }
        );
      }
    }
    const cleanRef = b.ref.trim().slice(0, 40);
    const p = await db.payment.create({
      data: {
        userId: u.id,
        kind: "banner_deco",
        plan: PAID_FRAME_PRICE,
        amount: PAID_FRAME_PRICE,
        phone,
        ref: `BDECO:${bannerKey}|${cleanRef}`,
        receipt,
      },
    });
    await notifyAdmins({
      title: `🖼️ طلب شراء بانر: ${BANNER_DECOS[bannerKey]?.n || bannerKey}`,
      body: `${u.name} (${u.email}) — ${PAID_FRAME_PRICE} ج.م • عملية: ${cleanRef}${receipt ? " • مرفق إيصال" : ""}`,
      link: "/admin?tab=pay",
      kind: "sub_admin",
    });
    return Response.json({ ok: true, id: p.id, charity: true, message: CHARITY_MSG });
  }

  if (b.kind === "decoration") {
    const frameKey = String(b.frameKey || "").trim();
    if (OWNER_ONLY_FRAME_KEYS.includes(frameKey)) {
      return Response.json({ error: "هذا الإطار مخصص للمالك/الأدمن الرئيسي فقط ولا يمكن شراؤه!" }, { status: 403 });
    }
    if (!PAID_FRAME_KEYS.includes(frameKey)) {
      return Response.json({ error: "إطار غير صالح" }, { status: 400 });
    }
    if (UNIQUE_FRAME_KEYS.includes(frameKey)) {
      const now = Date.now();
      const [owners, pendingOrders] = await Promise.all([
        db.userDecoration.findMany({ where: { frameKey }, select: { userId: true, expiresAt: true } }),
        db.payment.findMany({
          where: { kind: "decoration", status: "pending", ref: { startsWith: `DECO:${frameKey}|` } },
          select: { userId: true },
        }),
      ]);
      const activeOwner = owners.find((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > now);
      if (activeOwner) {
        return Response.json(
          {
            error:
              activeOwner.userId === u.id
                ? "أنت تمتلك هذا الإطار الحصري (1/1) بالفعل!"
                : "هذا الإطار حصري لشخص واحد فقط (1/1) وتم امتلاكه بالفعل!",
          },
          { status: 409 }
        );
      }
      if (pendingOrders.length) {
        return Response.json(
          {
            error: pendingOrders.some((x) => x.userId === u.id)
              ? "لديك طلب شراء قيد المراجعة لهذا الإطار بالفعل."
              : "هذا الإطار الحصري (1/1) محجوز حاليًا بطلب شراء قيد المراجعة!",
          },
          { status: 409 }
        );
      }
    }
    const cleanRef = b.ref.trim().slice(0, 40);
    const p = await db.payment.create({
      data: {
        userId: u.id,
        kind: "decoration",
        plan: PAID_FRAME_PRICE,
        amount: PAID_FRAME_PRICE,
        phone,
        ref: `DECO:${frameKey}|${cleanRef}`,
        receipt,
      },
    });
    await notifyAdmins({
      title: `🎨 طلب شراء إطار: ${FRAMES[frameKey]?.n || frameKey}`,
      body: `${u.name} (${u.email}) — ${PAID_FRAME_PRICE} ج.م • عملية: ${cleanRef}${receipt ? " • مرفق إيصال" : ""}`,
      link: "/admin?tab=pay",
      kind: "sub_admin",
    });
    return Response.json({ ok: true, id: p.id, charity: true, message: CHARITY_MSG });
  }

  const premium = b.kind === "premium";
  if (premium && !PLAN_CONFIG[+b.plan]) return Response.json({ error: "باقة غير صحيحة" }, { status: 400 });
  const amount = premium ? +b.plan : +b.amount;
  if (!(amount > 0)) return Response.json({ error: "اكتب المبلغ" }, { status: 400 });
  const p = await db.payment.create({
    data: {
      userId: u.id,
      kind: premium ? "premium" : "donation",
      plan: premium ? +b.plan : 0,
      amount,
      phone: phone || "—",
      ref: (b.ref?.trim() || (premium ? "" : "تبرع مباشر")).slice(0, 60),
      receipt,
      // Donations do NOT require admin confirmation!
      status: premium ? "pending" : "received",
    },
  });
  if (premium) {
    await notifyAdmins({
      title: `👑 طلب اشتراك ${PLAN_CONFIG[+b.plan]?.label || ""} — ${amount} ج.م`,
      body: `${u.name} (${u.email}) • عملية: ${b.ref?.trim() || ""}${receipt ? " • مرفق إيصال" : ""}`,
      link: "/admin?tab=pay",
      kind: "sub_admin",
    });
  } else {
    await notifyAdmins({
      title: `💖 تبرع جديد: ${amount} ج.م`,
      body: `من ${u.name} (${u.email}) — تم الاستلام تلقائيًا بدون حاجة لتأكيد`,
      link: "/admin?tab=pay",
      kind: "sub_admin",
    });
    await notifyUser({
      userId: u.id,
      title: "🙏 شكرًا من القلب على تبرعك!",
      body: `وصل دعمك بقيمة ${amount} ج.م! جزء من المبلغ هيطلع تلقائيًا لأعمال خيرية — جزاك الله كل خير ❤️`,
      link: "/premium#donate",
      kind: "info",
    });
  }
  return Response.json({ ok: true, id: p.id, status: p.status, charity: true, message: CHARITY_MSG });
});

export const GET = guard(async () => {
  await needAdmin();
  return Response.json(
    await db.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { name: true, email: true } } },
    })
  );
});

export const PATCH = guard(async (req) => {
  const me = await needAdmin();
  const { id, action } = await req.json();
  const p = await db.payment.findUnique({ where: { id }, include: { user: true } });
  if (!p || p.status !== "pending") return Response.json({ error: "غير متاح" }, { status: 400 });
  if (action === "approve") {
    if (p.kind === "premium") {
      const cfg = PLAN_CONFIG[p.plan] || LEGACY_PLAN_CONFIG[p.plan] || { tier: Math.max(1, Math.min(4, Math.round(p.plan / 10))), days: 30 };
      const base = p.user.premiumUntil && p.user.premiumUntil > new Date() ? p.user.premiumUntil : new Date();
      await db.user.update({
        where: { id: p.userId },
        data: { tier: cfg.tier, premiumUntil: new Date(+base + cfg.days * 864e5) },
      });
    } else if (p.kind === "banner_fx") {
      const m = String(p.ref || "").match(/^BFX:([a-z0-9_]+)\|(.*)$/i);
      const fxKey = m?.[1] || "";
      if (fxKey && PAID_BANNER_FX_KEYS.includes(fxKey)) {
        const dbKey = `bfx:${fxKey}`;
        const fxLabel = BANNER_FX.find((x) => x.key === fxKey)?.label || fxKey;
        if (UNIQUE_BANNER_FX_KEYS.includes(fxKey)) {
          const now = Date.now();
          const result = await db.$transaction(async (tx) => {
            const existing = await tx.userDecoration.findMany({
              where: { frameKey: dbKey },
              include: { user: { select: { name: true } } },
            });
            const otherOwner = existing.find(
              (r) => r.userId !== p.userId && (!r.expiresAt || new Date(r.expiresAt).getTime() > now)
            );
            if (otherOwner) {
              return { blocked: true, ownerName: otherOwner.user?.name || "عضو آخر" };
            }
            await tx.userDecoration.upsert({
              where: { userId_frameKey: { userId: p.userId, frameKey: dbKey } },
              create: { userId: p.userId, frameKey: dbKey, expiresAt: null, grantedBy: me.name || "Admin" },
              update: { expiresAt: null, grantedBy: me.name || "Admin" },
            });
            await tx.payment.update({ where: { id }, data: { status: "approved" } });
            return { blocked: false };
          });
          if (result.blocked) {
            return Response.json(
              {
                error: `المؤثر الحصري (1/1) مملوك حاليًا لـ «${result.ownerName}» — ارفض هذا الطلب أو اسحبه منه أولًا.`,
              },
              { status: 409 }
            );
          }
          await notifyUser({
            userId: p.userId,
            title: `🎉 تم تفعيل مؤثر ${fxLabel} (1/1 حصري)`,
            body: "مبروك! أصبحت المالك الوحيد لمؤثر البانر المتحرك الحصري — ادخل بروفايلك لتطبيقه.",
            link: "/profile",
            kind: "deco_gift",
          });
          return Response.json({ ok: true });
        }
        await db.userDecoration.upsert({
          where: { userId_frameKey: { userId: p.userId, frameKey: dbKey } },
          create: { userId: p.userId, frameKey: dbKey, expiresAt: null, grantedBy: me.name || "Admin" },
          update: { expiresAt: null, grantedBy: me.name || "Admin" },
        });
        await notifyUser({
          userId: p.userId,
          title: `🎉 تم تفعيل مؤثر ${fxLabel}`,
          body: "شكرًا لشرائك! مؤثر البانر المتحرك الآن ملكك دائمًا — ادخل بروفايلك لتطبيقه.",
          link: "/profile",
          kind: "deco_gift",
        });
      }
    } else if (p.kind === "banner_deco") {
      const m = String(p.ref || "").match(/^BDECO:([a-z0-9_]+)\|(.*)$/i);
      const bannerKey = m?.[1] || "";
      if (bannerKey && PAID_BANNER_KEYS.includes(bannerKey)) {
        const dbKey = `banner:${bannerKey}`;
        if (UNIQUE_BANNER_KEYS.includes(bannerKey)) {
          const now = Date.now();
          const result = await db.$transaction(async (tx) => {
            const existing = await tx.userDecoration.findMany({
              where: { frameKey: dbKey },
              include: { user: { select: { name: true } } },
            });
            const otherOwner = existing.find(
              (r) => r.userId !== p.userId && (!r.expiresAt || new Date(r.expiresAt).getTime() > now)
            );
            if (otherOwner) {
              return { blocked: true, ownerName: otherOwner.user?.name || "عضو آخر" };
            }
            await tx.userDecoration.upsert({
              where: { userId_frameKey: { userId: p.userId, frameKey: dbKey } },
              create: { userId: p.userId, frameKey: dbKey, expiresAt: null, grantedBy: me.name || "Admin" },
              update: { expiresAt: null, grantedBy: me.name || "Admin" },
            });
            await tx.payment.update({ where: { id }, data: { status: "approved" } });
            return { blocked: false };
          });
          if (result.blocked) {
            return Response.json(
              {
                error: `البانر الحصري (1/1) مملوك حاليًا لـ «${result.ownerName}» — ارفض هذا الطلب أو اسحبه منه أولًا.`,
              },
              { status: 409 }
            );
          }
          await notifyUser({
            userId: p.userId,
            title: `🎉 تم تفعيل ${BANNER_DECOS[bannerKey]?.n || bannerKey} (1/1 حصري)`,
            body: "مبروك! أصبحت المالك الوحيد لهذا البانر الحصري بشكل دائم — ادخل بروفايلك لتطبيقه.",
            link: "/profile",
            kind: "deco_gift",
          });
          return Response.json({ ok: true });
        }
        await db.userDecoration.upsert({
          where: { userId_frameKey: { userId: p.userId, frameKey: dbKey } },
          create: { userId: p.userId, frameKey: dbKey, expiresAt: null, grantedBy: me.name || "Admin" },
          update: { expiresAt: null, grantedBy: me.name || "Admin" },
        });
        await notifyUser({
          userId: p.userId,
          title: `🎉 تم تفعيل ${BANNER_DECOS[bannerKey]?.n || bannerKey}`,
          body: "شكرًا لشرائك! زينة البانر الآن ملكك بشكل دائم — ادخل بروفايلك لتطبيقها.",
          link: "/profile",
          kind: "deco_gift",
        });
      }
    } else if (p.kind === "decoration") {
      const info = parseDecoRef(p.ref);
      if (info && PAID_FRAME_KEYS.includes(info.frameKey)) {
        if (UNIQUE_FRAME_KEYS.includes(info.frameKey)) {
          const now = Date.now();
          const result = await db.$transaction(async (tx) => {
            const existing = await tx.userDecoration.findMany({
              where: { frameKey: info.frameKey },
              include: { user: { select: { name: true } } },
            });
            const otherOwner = existing.find(
              (r) => r.userId !== p.userId && (!r.expiresAt || new Date(r.expiresAt).getTime() > now)
            );
            if (otherOwner) {
              return { blocked: true, ownerName: otherOwner.user?.name || "عضو آخر" };
            }
            await tx.userDecoration.upsert({
              where: { userId_frameKey: { userId: p.userId, frameKey: info.frameKey } },
              create: { userId: p.userId, frameKey: info.frameKey, expiresAt: null, grantedBy: me.name || "Admin" },
              update: { expiresAt: null, grantedBy: me.name || "Admin" },
            });
            await tx.payment.update({ where: { id }, data: { status: "approved" } });
            return { blocked: false };
          });
          if (result.blocked) {
            return Response.json(
              {
                error: `الإطار الحصري (1/1) مملوك حاليًا لـ «${result.ownerName}» — ارفض هذا الطلب أو اسحبه منه أولًا.`,
              },
              { status: 409 }
            );
          }
          await notifyUser({
            userId: p.userId,
            title: `🎉 تم تفعيل إطار ${FRAMES[info.frameKey]?.n || info.frameKey} (1/1 حصري)`,
            body: "مبروك! أصبحت المالك الوحيد لهذا الإطار الحصري بشكل دائم — ادخل بروفايلك لتطبيقه.",
            link: "/profile",
            kind: "deco_gift",
          });
          return Response.json({ ok: true });
        }
        await db.userDecoration.upsert({
          where: { userId_frameKey: { userId: p.userId, frameKey: info.frameKey } },
          create: { userId: p.userId, frameKey: info.frameKey, expiresAt: null, grantedBy: me.name || "Admin" },
          update: { expiresAt: null, grantedBy: me.name || "Admin" },
        });
        await notifyUser({
          userId: p.userId,
          title: `🎉 تم تفعيل إطار ${FRAMES[info.frameKey]?.n || info.frameKey}`,
          body: "شكرًا لشرائك! الإطار الآن ملكك بشكل دائم — ادخل بروفايلك لتطبيقه.",
          link: "/profile",
          kind: "deco_gift",
        });
      }
    }
  }
  await db.payment.update({ where: { id }, data: { status: action === "approve" ? "approved" : "rejected" } });
  return Response.json({ ok: true });
});
