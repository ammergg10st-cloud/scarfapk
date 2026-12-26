import { db } from "@/lib/db";
import { needUser, needAdmin, guard } from "@/lib/auth";
import { FRAMES, PAID_FRAME_KEYS, PAID_FRAME_PRICE } from "@/lib/themes";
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

export const POST = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const phone = String(b.phone || "").replace(/[\s+\-]/g, "");
  if (!/^\d{11,12}$/.test(phone)) return Response.json({ error: "رقم الهاتف لازم يكون 11 أو 12 رقم" }, { status: 400 });
  if (!b.ref?.trim()) return Response.json({ error: "اكتب رقم العملية" }, { status: 400 });

  if (b.kind === "decoration") {
    const frameKey = String(b.frameKey || "").trim();
    if (!PAID_FRAME_KEYS.includes(frameKey)) {
      return Response.json({ error: "إطار غير صالح" }, { status: 400 });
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
        receipt: typeof b.receipt === "string" && b.receipt.startsWith(process.env.R2_PUBLIC_URL || "~") ? b.receipt : "",
      },
    });
    await notifyAdmins({
      title: `🎨 طلب شراء إطار: ${FRAMES[frameKey]?.n || frameKey}`,
      body: `${u.name} (${u.email}) — ${PAID_FRAME_PRICE} ج.م • عملية: ${cleanRef}`,
      link: "/admin?tab=pay",
      kind: "sub_admin",
    });
    return Response.json({ ok: true, id: p.id });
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
      phone,
      ref: b.ref.trim().slice(0, 60),
      receipt: typeof b.receipt === "string" && b.receipt.startsWith(process.env.R2_PUBLIC_URL || "~") ? b.receipt : "",
    },
  });
  return Response.json({ ok: true, id: p.id });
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
    } else if (p.kind === "decoration") {
      const info = parseDecoRef(p.ref);
      if (info && PAID_FRAME_KEYS.includes(info.frameKey)) {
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
