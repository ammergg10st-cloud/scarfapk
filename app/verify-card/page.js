"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ScarfIcon from "@/components/ScarfIcon";
import ScratchCard from "@/components/ScratchCard";

function VerifyInner() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setBusy(true);
    const r = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error || "رمز غير صحيح");
    setMsg("🎉 تم تفعيل حسابك بنجاح! جاري التحويل…");
    setTimeout(() => (location.href = "/"), 700);
  }

  return (
    <div className="lg-wrap">
      <div className="orb a" />
      <div className="orb b" />
      <div className="lcard" style={{ textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
          <ScarfIcon size={68} />
        </div>
        <h2 style={{ margin: "4px 0 6px" }}>🎫 بطاقة تفعيل Scarf</h2>
        <p className="hint" style={{ margin: "0 0 10px" }}>
          اخربش البطاقة السحرية بالماوس أو بإصبعك لتفعيل خانة الكود!
        </p>

        <ScratchCard label="✨ اخربش هنا لتفتح البطاقة" onReveal={() => setRevealed(true)}>
          <span className="scratch-badge">🎉 انفتحت البطاقة السرية!</span>
          <b style={{ color: "var(--cyan)", fontSize: 15 }}>انسخ الكود المكوّن من 6 أرقام من إيميلك</b>
          <span className="hint" style={{ fontSize: 12 }}>وأدخله بالأسفل لتفعيل حسابك فورًا</span>
        </ScratchCard>

        <form onSubmit={submit} style={{ marginTop: 12, textAlign: "start", opacity: revealed ? 1 : 0.72, transition: "opacity .35s" }}>
          <input
            style={{ width: "100%", margin: "6px 0" }}
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            style={{ width: "100%", margin: "6px 0", textAlign: "center", fontSize: 24, letterSpacing: 8, direction: "ltr" }}
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          {msg && <p style={{ color: "var(--cyan)", fontSize: 13 }}>{msg}</p>}
          {err && <p style={{ color: "#ff8a8a", fontSize: 13 }}>{err}</p>}
          <button className="btn c" type="submit" style={{ width: "100%", marginTop: 8 }} disabled={busy || code.length !== 6}>
            {busy ? "جارٍ التفعيل…" : "✨ تفعيل الحساب الآن"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function VerifyCardPage() {
  return (
    <Suspense fallback={<div className="box" style={{ textAlign: "center" }}>جارٍ التحميل…</div>}>
      <VerifyInner />
    </Suspense>
  );
}
