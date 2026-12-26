import Link from "next/link";
import AnimeQuiz from "@/components/AnimeQuiz";

export const dynamic = "force-dynamic";

export default function QuizPage() {
  return (
    <div style={{ maxWidth: 740, margin: "8px auto" }}>
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>🧠 تحدّي الأنمي</h1>
          <span className="hint">اختبر معلوماتك في JoJo, Jujutsu Kaisen, One Piece, Naruto, Bleach والمزيد!</span>
        </div>
        <Link href="/" className="btn g s">← الرئيسية</Link>
      </div>
      <AnimeQuiz />
    </div>
  );
}
