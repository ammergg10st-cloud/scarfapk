"use client";

export default function GlobalError({ reset }) {
  async function hardReset() {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
      }
    } catch {}
    window.location.href = "/";
  }

  return (
    <html lang="ar" dir="rtl">
      <body style={{ background: "#07071a", color: "#fff", fontFamily: "system-ui, sans-serif", margin: 0, padding: 24 }}>
        <div style={{ maxWidth: 460, margin: "60px auto", textAlign: "center", padding: 24, borderRadius: 18, background: "#12102c", border: "1px solid #00e5ff66" }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🛠️</div>
          <h2 style={{ margin: "0 0 8px" }}>Scarf — إعادة تشغيل مطلوبة</h2>
          <p style={{ color: "#b6b8d6", fontSize: 14, lineHeight: 1.6 }}>
            في تحديث جديد نزل للتطبيق أو ملفات مؤقتة قديمة. اضغط الزرار بالأسفل وهيرجع يفتح معاك طبيعي فورًا.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
            <button
              type="button"
              onClick={() => reset?.()}
              style={{ padding: "10px 18px", borderRadius: 12, border: 0, background: "#ff2e93", color: "#fff", fontWeight: 700, cursor: "pointer" }}
            >
              ↻ إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={hardReset}
              style={{ padding: "10px 18px", borderRadius: 12, border: 0, background: "#00e5ff", color: "#07071a", fontWeight: 800, cursor: "pointer" }}
            >
              🧹 مسح الكاش وإعادة التشغيل
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
