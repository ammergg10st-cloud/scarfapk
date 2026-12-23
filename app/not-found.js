import Link from "next/link";

export default function NotFound() {
  return (
    <div className="box" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center", borderColor: "var(--cyan)", padding: "30px 22px" }}>
      <div style={{ fontSize: 54, lineHeight: 1.1, marginBottom: 8 }}>🚫</div>
      <h2 style={{ margin: "6px 0" }}>المحتوى غير متوفر حاليًا</h2>
      <p className="hint" style={{ margin: "0 0 18px" }}>
        عذرًا! يبدو أن هذا الأنمي أو الحلقة أو المنشور قد <b>تم حذفه أو إخفاؤه من قِبل الإدارة</b>، أو أن الرابط غير صحيح.
      </p>
      <div className="row" style={{ justifyContent: "center" }}>
        <Link href="/" className="btn c">🏠 العودة للرئيسية</Link>
        <Link href="/events" className="btn p">🏆 المسابقات والأحداث</Link>
        <Link href="/manga" className="btn g">📚 المانجا</Link>
      </div>
    </div>
  );
}
