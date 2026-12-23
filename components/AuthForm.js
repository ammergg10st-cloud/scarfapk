"use client";
import { useState } from "react";
import ScarfIcon from "./ScarfIcon";
import ScratchCard from "./ScratchCard";

export default function AuthForm() {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [verifyEmail, setVerifyEmail] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const su = mode === "signup";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function go(e) {
    e?.preventDefault();
    setErr("");
    setInfo("");
    if (su && f.password !== f.confirm) return setErr("كلمتا المرور غير متطابقتين");
    setBusy(true);
    const r = await fetch("/api/auth/" + mode, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);

    if (j.needsVerify && j.email) {
      setVerifyEmail(j.email);
      setInfo("أرسلنا بطاقة كود التحقق (6 أرقام) إلى بريدك الإلكتروني.");
      return;
    }
    if (!r.ok) return setErr(j.error || "حدث خطأ");
    location.href = "/";
  }

  async function submitCode(e) {
    e?.preventDefault();
    setErr("");
    setInfo("");
    setBusy(true);
    const r = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: verifyEmail, code }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error || "رمز غير صحيح");
    location.href = "/";
  }

  async function resend() {
    setErr("");
    setInfo("");
    const r = await fetch("/api/auth/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: verifyEmail }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErr(j.error || "تعذر إعادة الإرسال");
    setInfo("تم إرسال رمز جديد إلى بريدك الإلكتروني.");
  }

  if (verifyEmail) {
    return (
      <div className="lg-wrap">
        <div className="orb a" />
        <div className="orb b" />
        <form className="lcard" onSubmit={submitCode}>
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
              <ScarfIcon size={64} />
            </div>
            <h2 style={{ margin: "6px 0 4px" }}>تأكيد البريد الإلكتروني</h2>
            <p className="hint" style={{ margin: 0, direction: "ltr" }}>{verifyEmail}</p>
          </div>
          <ScratchCard label="✨ اخربش البطاقة السحرية">
            <span className="scratch-badge">🎉 افتح بريدك الإلكتروني</span>
            <b style={{ color: "var(--cyan)", fontSize: 14 }}>اكتب رمز الـ6 أرقام هنا بالأسفل</b>
          </ScratchCard>
          <input
            style={{ width: "100%", margin: "8px 0", textAlign: "center", fontSize: 24, letterSpacing: 8, direction: "ltr" }}
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          {info && <p style={{ color: "var(--cyan)", fontSize: 13, margin: "6px 0" }}>{info}</p>}
          {err && <p style={{ color: "#ff8a8a", fontSize: 13, margin: "6px 0" }}>{err}</p>}
          <button className="btn c" type="submit" style={{ width: "100%", marginTop: 8 }} disabled={busy || code.length !== 6}>
            {busy ? "جارٍ التحقق…" : "تأكيد الدخول"}
          </button>
          <div className="row" style={{ justifyContent: "center", marginTop: 10 }}>
            <button type="button" className="btn g s" onClick={resend}>إعادة إرسال الرمز</button>
            <button type="button" className="btn g s" onClick={() => { setVerifyEmail(""); setCode(""); setErr(""); setInfo(""); }}>رجوع</button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="lg-wrap">
      <div className="orb a" />
      <div className="orb b" />
      <form className="lcard" onSubmit={go}>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
            <ScarfIcon size={68} />
          </div>
          <h2 style={{ margin: "8px 0 2px" }}>Scarf Studio</h2>
          <p className="hint" style={{ margin: 0 }}>أصواتنا .. تحيي عالمك المفضل</p>
        </div>

        <div className="row" style={{ justifyContent: "center", marginBottom: 12 }}>
          <button type="button" className={"btn s " + (!su ? "p" : "g")} onClick={() => { setMode("login"); setErr(""); }}>
            تسجيل الدخول
          </button>
          <button type="button" className={"btn s " + (su ? "p" : "g")} onClick={() => { setMode("signup"); setErr(""); }}>
            حساب جديد
          </button>
        </div>

        {su && <input style={{ width: "100%", margin: "6px 0" }} placeholder="الاسم" value={f.name} onChange={set("name")} required />}
        <input style={{ width: "100%", margin: "6px 0" }} type="email" placeholder="البريد الإلكتروني" value={f.email} onChange={set("email")} required />
        <input style={{ width: "100%", margin: "6px 0" }} type="password" placeholder="كلمة المرور" value={f.password} onChange={set("password")} required />
        {su && <input style={{ width: "100%", margin: "6px 0" }} type="password" placeholder="تأكيد كلمة المرور" value={f.confirm} onChange={set("confirm")} required />}
        {err && <p style={{ color: "#ff8a8a", fontSize: 13, margin: "6px 0" }}>{err}</p>}

        <button className="btn p" type="submit" style={{ width: "100%", marginTop: 10 }} disabled={busy}>
          {busy ? "جارٍ الدخول…" : su ? "إنشاء الحساب" : "دخول"}
        </button>
      </form>
    </div>
  );
}
