import assert from "node:assert/strict";
import {
  buildAlertEmail,
  buildEventEmail,
  buildOtpEmail,
  generateOtp,
  hashOtp,
  isGmailConfigured,
  isMailConfigured,
  isResendConfigured,
  sendMail,
} from "../lib/mail.mjs";
import { normalizeSocialUrl, parseSocialLinks, parseSocialMap } from "../lib/social.mjs";

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };

await t("isMailConfigured checks Gmail SMTP and RESEND_API_KEY", () => {
  assert.equal(isGmailConfigured({}), false);
  assert.equal(isResendConfigured({}), false);
  assert.equal(isMailConfigured({}), false);
  assert.equal(isGmailConfigured({ GMAIL_USER: "a@gmail.com" }), false);
  assert.equal(isGmailConfigured({ GMAIL_USER: "a@gmail.com", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" }), true);
  assert.equal(isMailConfigured({ GMAIL_USER: "a@gmail.com", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" }), true);
  assert.equal(isResendConfigured({ RESEND_API_KEY: "re_test_123" }), true);
  assert.equal(isMailConfigured({ RESEND_API_KEY: "re_test_123" }), true);
});

await t("generateOtp returns 6 digits and hashOtp is deterministic", () => {
  const code = generateOtp();
  assert.match(code, /^\d{6}$/);
  assert.equal(hashOtp(code), hashOtp(code));
  assert.notEqual(hashOtp("111111"), hashOtp("222222"));
});

await t("buildOtpEmail and buildAlertEmail escape HTML and include details", () => {
  const otp = buildOtpEmail({ name: "<b>Ali</b>", code: "123456", verifyUrl: "https://scarf.vercel.app/verify-card", iconUrl: "https://scarf.vercel.app/icons/icon-192.png" });
  assert.ok(otp.html.includes("123456"));
  assert.ok(!otp.html.includes("<b>Ali</b>"));
  assert.ok(otp.html.includes("https://scarf.vercel.app/verify-card"));
  assert.ok(otp.html.includes("https://scarf.vercel.app/icons/icon-192.png"));
  const alert = buildAlertEmail({ title: "Solo Leveling", body: "Ep 1", url: "https://scarf.vercel.app/watch/1", kindLabel: "حلقة جديدة" });
  assert.ok(alert.html.includes("https://scarf.vercel.app/watch/1"));
  assert.ok(alert.subject.includes("Solo Leveling"));
  const ev = buildEventEmail({ title: "مسابقة الدبلجة", prize: "500 ج.م", kind: "contest", url: "https://scarf.vercel.app/events" });
  assert.ok(ev.html.includes("500 ج.م"));
  assert.ok(ev.subject.includes("مسابقة الدبلجة"));
});

await t("sendMail returns unconfigured without calling fetch", async () => {
  let called = false;
  const r = await sendMail({ to: "a@b.com", subject: "s", html: "h", text: "t" }, {}, async () => { called = true; });
  assert.equal(r.ok, false);
  assert.equal(r.configured, false);
  assert.equal(called, false);
});

await t("sendMail sends Resend payload and scrubs key on error", async () => {
  let seen;
  const ok = await sendMail(
    { to: "u@example.com", subject: "hi", html: "<p>hi</p>", text: "hi" },
    { RESEND_API_KEY: "re_secret_999", MAIL_FROM: "Scarf <noreply@scarf.app>" },
    async (url, opts) => { seen = { url, opts }; return new Response("{}", { status: 200 }); }
  );
  assert.equal(ok.ok, true);
  assert.equal(seen.url, "https://api.resend.com/emails");
  assert.equal(seen.opts.headers.Authorization, "Bearer re_secret_999");

  const fail = await sendMail(
    { bcc: ["a@x.com", "b@x.com"], subject: "hi", html: "h", text: "t" },
    { RESEND_API_KEY: "re_secret_999" },
    async () => new Response("bad key re_secret_999", { status: 403 })
  );
  assert.equal(fail.ok, false);
  assert.equal(fail.sandboxBlocked, false);
  assert.ok(!fail.error.includes("re_secret_999"));

  const sandbox = await sendMail(
    { to: "other@gmail.com", subject: "hi", html: "h", text: "t" },
    { RESEND_API_KEY: "re_secret_999" },
    async () => new Response("You can only send testing emails to your own email address", { status: 403 })
  );
  assert.equal(sandbox.ok, false);
  assert.equal(sandbox.provider, "resend");
  assert.equal(sandbox.sandboxBlocked, true);
});

await t("social normalizer handles full URLs, bare domains, handles, and blocks unsafe schemes", () => {
  assert.equal(normalizeSocialUrl("youtube", "https://youtube.com/@scarf"), "https://youtube.com/@scarf");
  assert.equal(normalizeSocialUrl("youtube", "www.youtube.com/@scarf"), "https://www.youtube.com/@scarf");
  assert.equal(normalizeSocialUrl("youtube", "youtube.com/@scarf"), "https://youtube.com/@scarf");
  assert.equal(normalizeSocialUrl("youtube", "@scarf"), "https://www.youtube.com/@scarf");
  assert.equal(normalizeSocialUrl("instagram", "@scarf_ig"), "https://instagram.com/scarf_ig");
  assert.equal(normalizeSocialUrl("instagram", "instagram.com/scarf_ig"), "https://instagram.com/scarf_ig");
  assert.equal(normalizeSocialUrl("tiktok", "@scarf_tt"), "https://www.tiktok.com/@scarf_tt");
  assert.equal(normalizeSocialUrl("tiktok", "tiktok.com/@scarf_tt"), "https://tiktok.com/@scarf_tt");
  assert.equal(normalizeSocialUrl("tiktok", "scarf_tt"), "https://www.tiktok.com/@scarf_tt");
  assert.equal(normalizeSocialUrl("discord", "discord.gg/scarf"), "https://discord.gg/scarf");
  assert.equal(normalizeSocialUrl("discord", "scarf123"), "https://discord.gg/scarf123");
  assert.equal(normalizeSocialUrl("youtube", "javascript:alert(1)"), "");
  assert.equal(normalizeSocialUrl("instagram", "data:text/html,hi"), "");
  assert.equal(normalizeSocialUrl("tiktok", "vbscript:x"), "");
  assert.equal(normalizeSocialUrl("discord", "   "), "");

  const links = parseSocialLinks(JSON.stringify({ youtube: "@scarf", instagram: "javascript:alert(1)", tiktok: "tiktok.com/@scarf" }));
  assert.equal(links.length, 2);
  assert.equal(links[0].key, "youtube");
  assert.equal(links[0].url, "https://www.youtube.com/@scarf");
  assert.equal(links[1].key, "tiktok");
  assert.equal(links[1].url, "https://tiktok.com/@scarf");

  const map = parseSocialMap(JSON.stringify({ youtube: "@scarf" }));
  assert.equal(map.youtube, "@scarf");
  assert.equal(map.discord, "");
});

console.log(`\nكل اختبارات البريد نجحت (${n})`);
