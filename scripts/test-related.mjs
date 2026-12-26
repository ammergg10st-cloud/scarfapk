import assert from "node:assert/strict";
import { chunkItems, extractFranchiseStem, findRelatedAnime, groupFranchises, inferVideoMime } from "../lib/related.mjs";
import { formatCategories, hasCategory, parseCategories } from "../lib/categories.mjs";

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };

await t("extractFranchiseStem strips part and season suffixes", () => {
  assert.equal(extractFranchiseStem("جوجو الجزء 1"), "جوجو");
  assert.equal(extractFranchiseStem("جوجو الجزء 2"), "جوجو");
  assert.equal(extractFranchiseStem("JoJo Part 3"), "jojo");
  assert.equal(extractFranchiseStem("Attack on Titan Season 2"), "attack on titan");
});

await t("findRelatedAnime prioritizes seriesGroup and matching titles before same category", () => {
  const cur = { id: "a1", title: "جوجو الجزء 1", orig: "JoJo Part 1", seriesGroup: "", category: "أكشن", year: 2012 };
  const all = [
    cur,
    { id: "a2", title: "جوجو الجزء 2", orig: "JoJo Part 2", seriesGroup: "", category: "أكشن", year: 2013 },
    { id: "a3", title: "ناروتو", orig: "Naruto", seriesGroup: "", category: "أكشن", year: 2002 },
    { id: "a4", title: "فيلم رومانسي", orig: "Love", seriesGroup: "", category: "رومانسي", year: 2020 },
  ];
  const res = findRelatedAnime(cur, all, 10);
  assert.equal(res.length, 2);
  assert.equal(res[0].id, "a2");
  assert.equal(res[0]._relation, "part");
  assert.equal(res[1].id, "a3");
  assert.equal(res[1]._relation, "similar");

  const g1 = { id: "g1", title: "مغامرة غريبة", orig: "Stardust", seriesGroup: "JJBA", category: "خيال" };
  const g2 = { id: "g2", title: "الماس لا ينكسر", orig: "Diamond", seriesGroup: "JJBA", category: "أكشن" };
  const gRes = findRelatedAnime(g1, [g1, g2], 10);
  assert.equal(gRes.length, 1);
  assert.equal(gRes[0].id, "g2");
  assert.equal(gRes[0]._relation, "part");
});

await t("groupFranchises keeps only Part 1 on listings with partsCount badge", () => {
  const list = [
    { id: "j3", title: "جوجو الجزء 3", orig: "JoJo Part 3", year: 2014 },
    { id: "j1", title: "جوجو الجزء 1", orig: "JoJo Part 1", year: 2012 },
    { id: "j2", title: "جوجو الجزء 2", orig: "JoJo Part 2", year: 2013 },
    { id: "n1", title: "ناروتو", orig: "Naruto", year: 2002 },
  ];
  const grouped = groupFranchises(list);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].id, "j1");
  assert.equal(grouped[0]._partsCount, 3);
  assert.equal(grouped[1].id, "n1");
  assert.equal(grouped[1]._partsCount, 1);
});

await t("groupFranchises collapses subtitles with | : - and Arabic spelling variants into Part 1", () => {
  const list = [
    { id: "jj7", title: "مغامرة جوجو العجيبة | ملحمة السباق الفولاذي", orig: "JoJo's Bizarre Adventure: Steel Ball Run", year: 2025 },
    { id: "jj6", title: "مغامرة جوجو العجيبة - الجزء 6 محيط الحجر", orig: "JoJo's Bizarre Adventure: Stone Ocean", year: 2021 },
    { id: "jj1", title: "مغامرة جوجو العجيبة | الجزء الأول", orig: "JoJo's Bizarre Adventure: Phantom Blood", year: 2012 },
    { id: "jj2", title: "مغامرة جوجو العجيبة: الجزء الثاني", orig: "JoJo's Bizarre Adventure: Battle Tendency", year: 2013 },
    { id: "ds2", title: "قاتل الشياطين | موسم 2", orig: "Demon Slayer S2", year: 2021 },
    { id: "ds1", title: "قاتل الشياطين", orig: "Demon Slayer", year: 2019 },
    { id: "dn", title: "دفتر الموت", orig: "Death Note", year: 2006 },
  ];
  const grouped = groupFranchises(list);
  assert.equal(grouped.length, 3);
  const jojo = grouped.find((x) => x.id === "jj1");
  assert.ok(jojo, "JoJo Part 1 should be the single card");
  assert.equal(jojo._partsCount, 4);
  const ds = grouped.find((x) => x.id === "ds1");
  assert.ok(ds, "Demon Slayer Part 1 should be the single card");
  assert.equal(ds._partsCount, 2);
});

await t("chunkItems splits rows cleanly into max 6 cards per row", () => {
  const rows = chunkItems([1, 2, 3, 4, 5, 6, 7, 8], 6);
  assert.deepEqual(rows, [[1, 2, 3, 4, 5, 6], [7, 8]]);
  assert.deepEqual(chunkItems([], 6), []);
});

await t("multi-category parsing, deduplication, custom genres, and exact membership", () => {
  assert.deepEqual(parseCategories("أكشن, رومانسي، أكشن / سحر"), ["أكشن", "رومانسي", "سحر"]);
  assert.equal(formatCategories(["أكشن", "رومانسي", "أكشن", "سحر"]), "أكشن, رومانسي, سحر");
  assert.equal(hasCategory("أكشن, رومانسي", "أكشن"), true);
  assert.equal(hasCategory("أكشن, رومانسي", "رومانسي"), true);
  assert.equal(hasCategory("أكشن, رومانسي", "رعب"), false);
});

await t("inferVideoMime maps extensions cleanly", () => {
  assert.equal(inferVideoMime("", "ep1.mp4"), "video/mp4");
  assert.equal(inferVideoMime("", "ep1.webm"), "video/webm");
  assert.equal(inferVideoMime("video/webm", "x"), "video/webm");
});

console.log(`\nكل اختبارات الحلقات والأنمي المرتبط نجحت (${n})`);
