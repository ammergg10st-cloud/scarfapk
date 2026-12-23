import assert from "node:assert/strict";
import { buildAlertEmail, buildEventEmail, buildOtpEmail, generateOtp, hashOtp, isMailConfigured, sendMail } from "../lib/mail.mjs";

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };

await t("isMailConfigured checks RESEND_API_KEY", () => {
  assert.equal(isMailConfigured({}), false);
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
  assert.ok(!fail.error.includes("re_secret_999"));
});

console.log(`\nكل اختبارات البريد نجحت (${n})`);
