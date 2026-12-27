import { db } from "@/lib/db";
import { needUser, tierOf, isAdmin, guard } from "@/lib/auth";
import { THEMES, FRAMES, BANNER_DECOS, PAID_BANNER_FX_KEYS } from "@/lib/themes";
import { activePaidKeys, isFrameAllowed, profilePerks } from "@/lib/perks.mjs";
import { normalizeSocialUrl } from "@/lib/social.mjs";
import { BANNER_FX, sanitizeProfileMeta, parseProfileMeta } from "@/lib/profile-meta.mjs";

export const PATCH = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const perks = profilePerks(u, tierOf(u));
  const d = {};

  if (typeof b.name === "string" && b.name.trim()) d.name = b.name.trim().slice(0, 60);
  if (typeof b.bio === "string") d.bio = b.bio.slice(0, perks.bioMax);
  if (typeof b.statusText === "string") d.statusText = b.statusText.trim().slice(0, perks.statusMax);

  if ("photo" in b && typeof b.photo === "string") {
    if (b.photo === "" || /^https?:\/\//i.test(b.photo) || (b.photo.startsWith("data:image/") && b.photo.length < 450000)) {
      d.photo = b.photo;
    } else {
      return Response.json({ error: "حجم الصورة الشخصية كبير جدًا، اختر صورة أصغر" }, { status: 400 });
    }
  }

  if (typeof b.emailAlerts === "boolean") d.emailAlerts = b.emailAlerts;

  if (b.theme && THEMES[b.theme] && perks.themes.includes(b.theme)) {
    d.theme = b.theme;
  }
  if (b.frameStyle && FRAMES[b.frameStyle]) {
    let ownedPaid = [];
    if (!isAdmin(u) && FRAMES[b.frameStyle].paid) {
      const rows = await db.userDecoration
        .findMany({ where: { userId: u.id }, select: { frameKey: true, expiresAt: true } })
        .catch(() => []);
      ownedPaid = activePaidKeys(rows);
    }
    if (isFrameAllowed(b.frameStyle, u, tierOf(u), ownedPaid)) {
      d.frameStyle = b.frameStyle;
    } else if (FRAMES[b.frameStyle].paid) {
      return Response.json({ error: "هذا الإطار مدفوع (25 ج.م) أو غير مفعّل لحسابك" }, { status: 403 });
    }
  }

  if (perks.canBanner && "banner" in b && typeof b.banner === "string") {
    if (b.banner === "" || /^https?:\/\//i.test(b.banner) || (b.banner.startsWith("data:image/") && b.banner.length < 950000)) {
      d.banner = b.banner;
    } else {
      return Response.json({ error: "حجم صورة الغلاف كبير جدًا، اختر صورة أصغر" }, { status: 400 });
    }
  }

  if (perks.canBanner && "bannerDeco" in b && typeof b.bannerDeco === "string") {
    const key = b.bannerDeco.trim();
    if (key === "" || key === "none") {
      d.bannerDeco = "";
    } else if (BANNER_DECOS[key]) {
      const meta = BANNER_DECOS[key];
      if (meta.ownerOnly && !isAdmin(u)) {
        return Response.json({ error: "هذا البانر مخصص للأدمن الرئيسي فقط!" }, { status: 403 });
      }
      if (meta.paid && !isAdmin(u)) {
        const own = await db.userDecoration
          .findFirst({ where: { userId: u.id, frameKey: `banner:${key}` }, select: { expiresAt: true } })
          .catch(() => null);
        const active = own && (!own.expiresAt || new Date(own.expiresAt).getTime() > Date.now());
        if (!active) {
          return Response.json({ error: "هذه الزينة مدفوعة (25 ج.م) أو غير مفعّلة لحسابك" }, { status: 403 });
        }
      }
      d.bannerDeco = key;
    }
  }
  if (perks.canCustomTitle && typeof b.adminTitle === "string") {
    d.adminTitle = b.adminTitle.trim().slice(0, 60);
  }
  if ("profileMeta" in b && b.profileMeta) {
    const parsedMeta = parseProfileMeta(b.profileMeta);
    if (parsedMeta.bannerFx && PAID_BANNER_FX_KEYS.includes(parsedMeta.bannerFx) && !isAdmin(u)) {
      const ownFx = await db.userDecoration
        .findFirst({ where: { userId: u.id, frameKey: `bfx:${parsedMeta.bannerFx}` }, select: { expiresAt: true } })
        .catch(() => null);
      const activeFx = ownFx && (!ownFx.expiresAt || new Date(ownFx.expiresAt).getTime() > Date.now());
      if (!activeFx) {
        const fxLabel = BANNER_FX.find((x) => x.key === parsedMeta.bannerFx)?.label || parsedMeta.bannerFx;
        return Response.json(
          { error: `حركة البانر الحصرية «${fxLabel}» مدفوعة (25 ج.م) أو غير مفعّلة لحسابك` },
          { status: 403 }
        );
      }
    }
    d.profileMeta = sanitizeProfileMeta(parsedMeta);
  }
  if (perks.socialKeys.length > 0 && typeof b.social === "string") {
    try {
      const parsed = JSON.parse(b.social || "{}");
      const clean = {};
      for (const k of perks.socialKeys) {
        if (typeof parsed[k] === "string") clean[k] = normalizeSocialUrl(k, parsed[k]);
      }
      d.social = JSON.stringify(clean);
    } catch {}
  }

  return Response.json(await db.user.update({ where: { id: u.id }, data: d, select: { id: true } }));
});
