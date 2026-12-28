"use client";

export default function ErrorPage({ error, reset }) {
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
    <div className="box" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center", padding: "28px 18px" }}>
      <div style={{ fontSize: 48, marginBottom: 8 }}>⚠️</div>
      <h2 style={{ margin: "0 0 6px" }}>حصل خطأ بسيط أثناء التحميل</h2>
      <p className="hint" style={{ margin: "0 0 16px" }}>
        ممكن يكون نزل تحديث جديد أو الكاش قديم على الجهاز. اضغط إعادة المحاولة أو مسح الكاش.
      </p>
      {error?.digest && (
        <p className="hint" style={{ fontSize: 11, direction: "ltr" }}>ref: {error.digest}</p>
      )}
      <div className="row" style={{ justifyContent: "center", gap: 8 }}>
        <button type="button" className="btn p" onClick={() => reset?.()}>
          ↻ إعادة المحاولة
        </button>
        <button type="button" className="btn c" onClick={hardReset}>
          🧹 مسح الكاش وفتح الرئيسية
        </button>
      </div>
    </div>
  );
}
