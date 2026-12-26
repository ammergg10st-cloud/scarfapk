"use client";
import { useState } from "react";

export default function PayForm({ kind, plan, number, label }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ phone: "", ref: "", amount: plan || "" });
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [file, setFile] = useState(null);

  async function copyNum() {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function send() {
    let receipt = "";
    if (file) {
      const u = await (
        await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, type: file.type }),
        })
      ).json();
      if (!u.uploadUrl) return setMsg("تعذر رفع الإيصال");
      await fetch(u.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      receipt = u.publicUrl;
    }
    const r = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, plan, ...f, receipt }),
    });
    if (r.status === 401) return (location.href = "/login");
    const j = await r.json();
    setMsg(r.ok ? "✅ تم الإرسال. سيتم التفعيل بعد مراجعة التحويل." : j.error);
  }

  if (!open) {
    return (
      <button className={"btn " + (plan === 250 ? "" : plan === 35 || plan === 30 ? "p" : "g")} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }

  return (
    <div style={{ textAlign: "start", marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="box" style={{ margin: 0, textAlign: "center" }}>
        <span className="hint">حوّل المبلغ على الرقم:</span>
        <div style={{ fontSize: 22, fontWeight: 700, color: "var(--org)", direction: "ltr", margin: "4px 0" }}>
          {number}
        </div>
        <button type="button" className="btn g s" onClick={copyNum}>
          {copied ? "✔ تم النسخ" : "نسخ الرقم"}
        </button>
      </div>

      {!plan && (
        <>
          <div className="row" style={{ justifyContent: "center" }}>
            {[10, 20, 50, 100].map((v) => (
              <button
                type="button"
                key={v}
                className={"btn s " + (String(f.amount) === String(v) ? "p" : "g")}
                onClick={() => setF({ ...f, amount: v })}
              >
                {v} ج
              </button>
            ))}
          </div>
          <input
            placeholder="مبلغ آخر"
            type="number"
            value={f.amount}
            onChange={(e) => setF({ ...f, amount: e.target.value })}
          />
        </>
      )}

      <input
        placeholder="رقم هاتفك (11 أو 12 رقم)"
        inputMode="numeric"
        value={f.phone}
        onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 12) })}
      />
      <input
        placeholder="رقم العملية"
        value={f.ref}
        onChange={(e) => setF({ ...f, ref: e.target.value })}
      />
      <label className="hint">
        صورة الإيصال (اختياري){" "}
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
      </label>
      <div className="row">
        <button className="btn p s" onClick={send}>
          إرسال
        </button>
        <button className="btn g s" onClick={() => setOpen(false)}>
          إلغاء
        </button>
      </div>
      {msg && <p style={{ margin: 0, fontSize: 13 }}>{msg}</p>}
    </div>
  );
}
