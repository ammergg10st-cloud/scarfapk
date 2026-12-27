"use client";
import { useState } from "react";
import ReceiptUploader from "./ReceiptUploader";

export default function PayForm({ kind, plan, number, label }) {
  const isDonation = kind === "donation";
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ phone: "", ref: "", amount: plan || "", receipt: "" });
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyNum() {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function send() {
    setMsg("");
    setIsErr(false);
    if (!isDonation) {
      if (!/^\d{11,12}$/.test(f.phone.replace(/\D/g, ""))) {
        setIsErr(true);
        return setMsg("رقم الهاتف لازم يكون 11 أو 12 رقم");
      }
      if (!f.ref.trim()) {
        setIsErr(true);
        return setMsg("اكتب رقم عملية التحويل");
      }
    } else if (!(Number(f.amount) > 0)) {
      setIsErr(true);
      return setMsg("اختار أو اكتب مبلغ التبرع");
    }

    setBusy(true);
    try {
      const r = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, plan, ...f }),
      });
      if (r.status === 401) {
        location.href = "/login";
        return;
      }
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setDone(true);
        setMsg(
          isDonation
            ? `🙏 شكرًا من القلب على تبرعك (${f.amount} ج.م)! وصل دعمك فورًا بدون حاجة لتأكيد.`
            : "✅ تم إرسال طلب الاشتراك بنجاح! سيتم التفعيل بعد مراجعة التحويل."
        );
        setF({ phone: "", ref: "", amount: plan || "", receipt: "" });
      } else {
        setIsErr(true);
        setMsg(j.error || "حدث خطأ");
      }
    } catch {
      setIsErr(true);
      setMsg("تعذر الاتصال بالسيرفر");
    }
    setBusy(false);
  }

  if (!open) {
    return (
      <button
        className={"btn " + (plan === 250 ? "" : plan === 35 || plan === 30 ? "p" : "g")}
        onClick={() => {
          setDone(false);
          setMsg("");
          setOpen(true);
        }}
      >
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
        placeholder={isDonation ? "رقم هاتفك (اختياري)" : "رقم هاتفك (11 أو 12 رقم)"}
        inputMode="numeric"
        value={f.phone}
        onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 12) })}
      />
      <input
        placeholder={isDonation ? "رقم العملية أو رسالة قصيرة (اختياري)" : "رقم العملية"}
        value={f.ref}
        onChange={(e) => setF({ ...f, ref: e.target.value })}
      />
      <ReceiptUploader
        value={f.receipt}
        onChange={(url) => setF((cur) => ({ ...cur, receipt: url }))}
        label="📷 رفع صورة الإيصال (اختياري)"
      />
      <div className="row">
        <button className="btn p s" disabled={busy} onClick={send}>
          {busy ? "جاري الإرسال…" : isDonation ? "💖 إرسال التبرع" : "✅ إرسال الطلب"}
        </button>
        <button className="btn g s" onClick={() => setOpen(false)}>
          {done ? "إغلاق" : "إلغاء"}
        </button>
      </div>

      {msg && (
        <div
          className={done ? "charity-note" : ""}
          style={{
            margin: 0,
            fontSize: 13,
            textAlign: "center",
            color: isErr ? "#ff9eb0" : done ? "#eafff3" : "var(--cyan)",
          }}
        >
          <div>{msg}</div>
          {done && (
            <div style={{ marginTop: 6, fontWeight: 800, color: "#4ade80", fontSize: 12.5 }}>
              {isDonation
                ? "🤲 جزاك الله خيرًا! جزء من تبرعك هيطلع تلقائيًا لأعمال خيرية ❤️"
                : "🤲 شكرًا لدعمك! جزء من هذا المبلغ هيطلع تلقائيًا لأعمال خيرية ❤️"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
