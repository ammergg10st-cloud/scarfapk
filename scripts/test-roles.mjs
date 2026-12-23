import assert from "node:assert/strict";
import { can, effectiveRole, isAllowedAdminEmail, ROLES, ASSIGNABLE_ROLES } from "../lib/roles.mjs";
import { profilePerks } from "../lib/perks.mjs";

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

t("Graduated profile perks strictly decrease from ADMIN -> MINI_ADMIN -> UPLOADERS -> USER", () => {
  const pAdmin = profilePerks(superAdmin, 0, ENV);
  const pMini = profilePerks(miniAdmin, 0, ENV);
  const pVid = profilePerks(videoUp, 0, ENV);
  const pManga = profilePerks(mangaUp, 0, ENV);
  const pMax = profilePerks(user, 3, ENV);
  const pPlus = profilePerks(user, 2, ENV);
  const pUser = profilePerks(user, 0, ENV);

  assert.equal(pAdmin.canBanner, true);
  assert.equal(pAdmin.frames.length, 5);
  assert.equal(pAdmin.themes.length, 6);
  assert.equal(pAdmin.socialKeys.length, 4);

  assert.equal(pMini.canBanner, true);
  assert.equal(pMini.frames.length, 4);
  assert.equal(pMini.themes.length, 4);
  assert.equal(pMini.socialKeys.length, 2);

  assert.equal(pVid.canBanner, false);
  assert.equal(pVid.frames.length, 3);
  assert.equal(pVid.themes.length, 3);
  assert.equal(pVid.socialKeys.length, 1);

  assert.equal(pManga.canBanner, false);
  assert.equal(pManga.frames.length, 3);
  assert.equal(pManga.themes.length, 3);
  assert.equal(pManga.socialKeys.length, 1);

  assert.ok(pMax.frames.length > pPlus.frames.length);
  assert.ok(pPlus.frames.length > pUser.frames.length);
  assert.equal(pUser.themes.length, 1);
});

console.log(`\nكل اختبارات الصلاحيات نجحت (${n})`);
