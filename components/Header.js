import Link from "next/link";
import { getUser, isAdmin, tierOf } from "@/lib/auth";
import LogoutBtn from "./LogoutBtn";
export default async function Header() {
  const u = await getUser();
  return (
    <header className="top">
      <Link href="/"><img src="/icons/icon-192.png" alt="Scarf" /></Link>
      <nav><Link href="/">الرئيسية</Link><Link href="/news">📣 الأخبار</Link><Link href="/music">🎵 الموسيقى</Link><Link href="/favorites">♥ المفضلة</Link><Link href="/premium">👑 Premium</Link><Link href="/download">⬇ تحميل التطبيق</Link>{isAdmin(u) && <Link href="/admin">⚙ الإدارة</Link>}</nav>
      {u ? <span className="row"><Link href="/profile" className="row">{u.photo ? <img src={u.photo} alt="" style={{ width: 30, height: 30, borderRadius: "50%", objectFit: "cover", border: tierOf(u) >= 2 ? "2px solid #f8c33e" : "none" }} /> : "👤"} {tierOf(u) ? "👑 " : ""}{u.name}</Link><LogoutBtn /></span> : <Link className="btn p s" href="/login">تسجيل الدخول</Link>}
    </header>
  );
}
