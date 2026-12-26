import Link from "next/link";
import PersonalityTest from "@/components/PersonalityTest";

export const dynamic = "force-dynamic";

export default function PersonalityPage() {
  return (
    <div style={{ maxWidth: 720, margin: "8px auto" }}>
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>🔮 أي شخصية أنمي تشبهك؟</h1>
          <span className="hint">جاوب على 6 أسئلة سريعة واكتشف توأمك في عالم الأنمي!</span>
        </div>
        <Link href="/" className="btn g s">← الرئيسية</Link>
      </div>
      <PersonalityTest />
    </div>
  );
}
