import assert from "node:assert/strict";
import { can, effectiveRole, isAllowedAdminEmail, ROLES, ASSIGNABLE_ROLES } from "../lib/roles.mjs";
import { activePaidKeys, isFrameAllowed, profilePerks, UNIQUE_DECO_KEYS } from "../lib/perks.mjs";

const ENV = "mhanedeman@gmail.com";
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("✓", name); };

const superAdmin = { email: "mhanedeman@gmail.com", role: "ADMIN" };
const fakeAdmin = { email: "attacker@gmail.com", role: "ADMIN" };
const miniAdmin = { email: "mini@scarf.local", role: "MINI_ADMIN" };
const videoUp = { email: "vid@scarf.local", role: "VIDEO_UPLOADER" };
const mangaUp = { email: "manga@scarf.local", role: "MANGA_UPLOADER" };
const user = { email: "user@scarf.local", role: "USER" };

t("ADMIN_EMAIL matching is case-insensitive and supports multiple emails", () => {
  assert.equal(isAllowedAdminEmail("MHANEDEMAN@GMAIL.COM", ENV), true);
  assert.equal(isAllowedAdminEmail("other@gmail.com", ENV), false);
  assert.equal(isAllowedAdminEmail("b@x.com", "a@x.com, b@x.com"), true);
});

t("ADMIN is not in ASSIGNABLE_ROLES", () => {
  assert.equal(ASSIGNABLE_ROLES.includes(ROLES.ADMIN), false);
  assert.deepEqual(ASSIGNABLE_ROLES, ["USER", "VIDEO_UPLOADER", "MANGA_UPLOADER", "MINI_ADMIN"]);
});

t("Super Admin with allowed email has full access", () => {
  assert.equal(effectiveRole(superAdmin, ENV), "ADMIN");
  assert.equal(can(superAdmin, "payments:manage", ENV), true);
  assert.equal(can(superAdmin, "users:roles", ENV), true);
  assert.equal(can(superAdmin, "ads:manage", ENV), true);
  assert.equal(can(superAdmin, "anime:delete", ENV), true);
  assert.equal(can(superAdmin, "manga:manage", ENV), true);
});

t("Fake ADMIN with non-allowed email is downgraded to USER", () => {
  assert.equal(effectiveRole(fakeAdmin, ENV), "USER");
  assert.equal(can(fakeAdmin, "panel:access", ENV), false);
  assert.equal(can(fakeAdmin, "payments:manage", ENV), false);
  assert.equal(can(fakeAdmin, "episodes:upload", ENV), false);
});

t("MINI_ADMIN has limited access only", () => {
  assert.equal(can(miniAdmin, "panel:access", ENV), true);
  assert.equal(can(miniAdmin, "anime:edit", ENV), true);
  assert.equal(can(miniAdmin, "episodes:upload", ENV), true);
  assert.equal(can(miniAdmin, "manga:manage", ENV), true);
  assert.equal(can(miniAdmin, "users:ban", ENV), true);
  assert.equal(can(miniAdmin, "payments:manage", ENV), false);
  assert.equal(can(miniAdmin, "ads:manage", ENV), false);
  assert.equal(can(miniAdmin, "users:roles", ENV), false);
  assert.equal(can(miniAdmin, "users:delete", ENV), false);
  assert.equal(can(miniAdmin, "anime:delete", ENV), false);
  assert.equal(can(miniAdmin, "episodes:delete", ENV), false);
});

t("VIDEO_UPLOADER can only manage anime creation and episodes", () => {
  assert.equal(can(videoUp, "panel:access", ENV), true);
  assert.equal(can(videoUp, "episodes:upload", ENV), true);
  assert.equal(can(videoUp, "episodes:edit", ENV), true);
  assert.equal(can(videoUp, "anime:create", ENV), true);
  assert.equal(can(videoUp, "manga:manage", ENV), false);
  assert.equal(can(videoUp, "users:view", ENV), false);
  assert.equal(can(videoUp, "payments:manage", ENV), false);
  assert.equal(can(videoUp, "ads:manage", ENV), false);
  assert.equal(can(videoUp, "episodes:delete", ENV), false);
});

t("MANGA_UPLOADER can only manage manga", () => {
  assert.equal(can(mangaUp, "panel:access", ENV), true);
  assert.equal(can(mangaUp, "manga:manage", ENV), true);
  assert.equal(can(mangaUp, "episodes:upload", ENV), false);
  assert.equal(can(mangaUp, "anime:create", ENV), false);
  assert.equal(can(mangaUp, "users:view", ENV), false);
  assert.equal(can(mangaUp, "payments:manage", ENV), false);
  assert.equal(can(mangaUp, "manga:delete", ENV), false);
});

t("USER has no staff permissions", () => {
  assert.equal(can(user, "panel:access", ENV), false);
  assert.equal(can(user, "manga:manage", ENV), false);
  assert.equal(can(user, "episodes:upload", ENV), false);
});

t("All roles can customize core profile fields while higher ranks keep custom titles and higher limits", () => {
  const pAdmin = profilePerks(superAdmin, 0, ENV);
  const pMini = profilePerks(miniAdmin, 0, ENV);
  const pVid = profilePerks(videoUp, 0, ENV);
  const pManga = profilePerks(mangaUp, 0, ENV);
  const pVip = profilePerks(user, 4, ENV);
  const pMax = profilePerks(user, 3, ENV);
  const pPlus = profilePerks(user, 2, ENV);
  const pLite = profilePerks(user, 1, ENV);
  const pUser = profilePerks(user, 0, ENV);

  for (const p of [pMini, pVid, pManga, pUser]) {
    assert.equal(p.canBanner, true);
    assert.equal(p.frames.length, 10);
    assert.equal(p.themes.length, 20);
    assert.equal(p.socialKeys.length, 4);
  }
  // Super Admin gets ALL 10 free + 17 Premium + 26 paid JoJo/JJK/Bleach/AOT frames FREE (53 total)!
  assert.equal(pAdmin.frames.length, 53);
  assert.equal(pAdmin.frames.includes("bleach_ichigo"), true);
  assert.equal(pAdmin.frames.includes("bleach_rukia"), true);
  assert.equal(pAdmin.frames.includes("aot_levi"), true);
  assert.equal(pAdmin.frames.includes("aot_mikasa"), true);
  assert.equal(pAdmin.frames.includes("aot_eren"), true);
  assert.equal(pAdmin.frames.includes("jojo_jotaro"), true);
  assert.equal(pAdmin.frames.includes("jojo_dio"), true);
  assert.equal(pAdmin.frames.includes("jojo_joseph_egypt"), true);
  assert.equal(pAdmin.frames.includes("jojo_kars"), true);
  assert.equal(pAdmin.frames.includes("jjk_toji"), true);
  assert.equal(pAdmin.frames.includes("jjk_gojo"), true);
  assert.equal(pAdmin.frames.includes("jjk_maki"), true);
  assert.equal(pAdmin.frames.includes("jjk_yuji"), true);
  assert.equal(UNIQUE_DECO_KEYS.includes("jjk_toji"), true);
  assert.equal(pLite.frames.length, 13); // 10 free + 3 Lite
  assert.equal(pPlus.frames.length, 17); // +4 Plus
  assert.equal(pMax.frames.length, 22);  // +5 Max
  assert.equal(pVip.frames.length, 27);  // +5 Annual VIP (all 17 PNG decorations!)
  assert.equal(pVip.frames.includes("jojo_jotaro"), false); // Paid frames NOT free even for VIP
  assert.equal(pVip.frames.includes("jjk_toji"), false);
  assert.equal(pVip.frames.includes("jjk_gojo"), false);
  assert.equal(pLite.frames.includes("deco_sakura"), true);
  assert.equal(pLite.frames.includes("deco_fangs"), false);
  assert.equal(pPlus.frames.includes("deco_fangs"), true);
  assert.equal(pPlus.frames.includes("deco_relic"), false);
  assert.equal(pMax.frames.includes("deco_relic"), true);
  assert.equal(pMax.frames.includes("deco_katana"), false);
  assert.equal(pVip.frames.includes("deco_katana"), true);
  assert.equal(pVip.frames.includes("deco_knight"), true);
  assert.equal(pUser.frames.includes("deco_sakura"), false);

  // Paid JoJo trial / permanent unlock logic
  const future = new Date(Date.now() + 86400e3).toISOString();
  const past = new Date(Date.now() - 86400e3).toISOString();
  const owned = activePaidKeys([
    { frameKey: "jojo_dio", expiresAt: future },
    { frameKey: "jojo_kira", expiresAt: past },
    { frameKey: "jojo_bruno", expiresAt: null },
  ]);
  assert.deepEqual(owned, ["jojo_dio", "jojo_bruno"]);
  assert.equal(isFrameAllowed("jojo_dio", user, 0, owned, ENV), true);
  assert.equal(isFrameAllowed("jojo_bruno", user, 0, owned, ENV), true);
  assert.equal(isFrameAllowed("jojo_kira", user, 0, owned, ENV), false);
  assert.equal(isFrameAllowed("jjk_toji", user, 0, owned, ENV), false);
  assert.equal(isFrameAllowed("jjk_toji", user, 0, ["jjk_toji"], ENV), true); // 1-of-1 unique owner allowed!
  assert.equal(isFrameAllowed("jojo_jotaro", superAdmin, 0, [], ENV), true);
  assert.equal(isFrameAllowed("jjk_toji", superAdmin, 0, [], ENV), true);
  assert.equal(pAdmin.canCustomTitle, true);
  assert.equal(pMini.canCustomTitle, true);
  assert.equal(pUser.canCustomTitle, false);
  assert.ok(pAdmin.bioMax > pMini.bioMax);
  assert.ok(pMini.bioMax > pUser.bioMax);
  assert.ok(pAdmin.statusMax > pMini.statusMax);
  assert.ok(pMax.bioMax > pPlus.bioMax);
  assert.ok(pPlus.bioMax > pUser.bioMax);
});

console.log(`\nكل اختبارات الصلاحيات نجحت (${n})`);
