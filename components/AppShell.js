"use client";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useInstall } from "./InstallProvider";
import NotifBell from "./NotifBell";
import ScarfIcon from "./ScarfIcon";

const CATS = ["أكشن", "مغامرات", "خيال", "كوميديا", "رومانسي", "دراما", "غموض", "رياضي", "مدرسي"];

function ShellInner({ user, isAdmin, canPanel, tier, children }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const { triggerInstall, installed } = useInstall();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(params.get("q") || "");

  const cat = params.get("cat") || "";
  const type = params.get("type") || "";
  const sort = params.get("sort") || "";
  const view = params.get("view") || "";

  const isHome = pathname === "/" && !cat && !type && !sort && !view && !params.get("q");
  const close = () => setOpen(false);

  function onSearch(e) {
    e.preventDefault();
    const s = q.trim();
    router.push(s ? `/?q=${encodeURIComponent(s)}` : "/");
    close();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    location.href = "/";
  }

  return (
    <>
      <header className="top">
        <button className="ib" aria-label="القائمة" onClick={() => setOpen((v) => !v)}>
          ☰
        </button>
        <Link href="/" className="brand" onClick={close} aria-label="Scarf">
          <ScarfIcon size={38} />
        </Link>
        <form className="hsearch" onSubmit={onSearch}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="🔍 ابحث عن أنمي…"
            aria-label="بحث"
          />
        </form>
        <div className="hact">
          <NotifBell signedIn={!!user} />
          <Link href="/premium#donate" className="don" title="ادعم Scarf" aria-label="تبرع">
            💖
          </Link>
          {!installed && (
            <button className="btn g s ins-only" onClick={triggerInstall}>
              ⬇ تثبيت
            </button>
          )}
          {user && (
            <span className="chip in">
              {user.photo ? <img src={user.photo} alt="" /> : "👤"} {tier ? "👑 " : ""}
              {user.name}
              {user.roleLabel && user.role !== "USER" ? ` • ${user.roleLabel}` : ""}
            </span>
          )}
          {user ? (
            <Link className="btn p s" href="/profile">
              👤 حسابي
            </Link>
          ) : (
            <Link className="btn p s" href="/login">
              تسجيل الدخول
            </Link>
          )}
        </div>
      </header>

      <div className="shell">
        <div className={"sd-bg" + (open ? " open" : "")} onClick={close} />
        <aside className={"sd" + (open ? " open" : "")}>
          {user && (
            <div className="sd-acc">
              <div className="row" style={{ margin: 0, gap: 10, flexWrap: "nowrap" }}>
                <div className="av" style={{ width: 42, height: 42, fontSize: 16, marginInlineStart: 0, flexShrink: 0 }}>
                  {user.photo ? <img src={user.photo} alt="" /> : (user.name || "S")[0].toUpperCase()}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b style={{ display: "block", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {user.name} {tier ? "👑" : ""}
                  </b>
                  {user.email && (
                    <span className="hint" style={{ display: "block", fontSize: 11, direction: "ltr", textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {user.email}
                    </span>
                  )}
                  <span className={"tag" + (isAdmin ? " gold" : canPanel ? " ok" : "")} style={{ fontSize: 10, marginTop: 3 }}>
                    {user.roleLabel || "عضو"}
                  </span>
                </div>
              </div>
              <div className="row" style={{ margin: "8px 0 0", gap: 6 }}>
                <Link href="/profile" className="btn c s" style={{ flex: 1, padding: "4px 8px", fontSize: 12 }} onClick={close}>
                  حسابي
                </Link>
                <Link href={`/u/${user.id}`} className="btn g s" style={{ flex: 1, padding: "4px 8px", fontSize: 12 }} onClick={close}>
                  بروفايلي
                </Link>
              </div>
            </div>
          )}
          <Link href="/" className={isHome ? "on" : ""} onClick={close}>
            🏠 الرئيسية
          </Link>
          <Link href="/?sort=latest" className={pathname === "/" && sort === "latest" ? "on" : ""} onClick={close}>
            🆕 أحدث الحلقات
          </Link>
          <Link href="/?sort=top" className={pathname === "/" && sort === "top" ? "on" : ""} onClick={close}>
            🔥 الأكثر مشاهدة
          </Link>
          <Link href="/favorites" className={pathname === "/favorites" ? "on" : ""} onClick={close}>
            ♥ قائمة المفضلة
          </Link>
          <Link href="/?view=soon" className={pathname === "/" && view === "soon" ? "on" : ""} onClick={close}>
            ⏳ قريبًا
          </Link>
          <Link href="/?type=movie" className={pathname === "/" && type === "movie" ? "on" : ""} onClick={close}>
            🎬 الأفلام
          </Link>
          <Link href="/?type=series" className={pathname === "/" && type === "series" ? "on" : ""} onClick={close}>
            📺 المسلسلات
          </Link>
          <Link href="/music" className={pathname === "/music" ? "on" : ""} onClick={close}>
            🎵 الموسيقى
          </Link>
          <Link href="/manga" className={pathname.startsWith("/manga") ? "on" : ""} onClick={close}>
            📚 المانجا
          </Link>
          <Link href="/events" className={pathname === "/events" ? "on" : ""} onClick={close}>
            🏆 المسابقات والأحداث
          </Link>
          <Link href="/members" className={pathname === "/members" || pathname.startsWith("/u/") ? "on" : ""} onClick={close}>
            👥 الأعضاء والمبدعون
          </Link>
          <Link href="/premium#donate" onClick={close}>
            💖 تبرع
          </Link>
          <Link href="/news" className={pathname === "/news" ? "on" : ""} onClick={close}>
            📣 الأخبار والمجتمع
          </Link>
          <Link href="/download" className={pathname === "/download" ? "on" : ""} onClick={close}>
            ⬇ تحميل التطبيق
          </Link>
          <Link href="/profile" className={pathname === "/profile" ? "on" : ""} onClick={close}>
            👤 ملفي
          </Link>
          {(isAdmin || canPanel) && (
            <>
              <h4 style={{ color: "var(--org)" }}>أدوات النشر والإدارة</h4>
              <Link href="/admin?tab=anime" className={pathname === "/admin" && params.get("tab") === "anime" ? "on" : ""} onClick={close}>
                ➕ إضافة أنمي
              </Link>
              <Link href="/admin?tab=ep" className={pathname === "/admin" && params.get("tab") === "ep" ? "on" : ""} onClick={close}>
                📤 رفع حلقة
              </Link>
              <Link href="/admin?tab=manga" className={pathname === "/admin" && params.get("tab") === "manga" ? "on" : ""} onClick={close}>
                📚 إدارة المانجا
              </Link>
              <Link href="/admin" className={pathname === "/admin" && !params.get("tab") ? "on" : ""} onClick={close}>
                ⚙ {isAdmin ? "لوحة الإدارة الكاملة" : "لوحة الطاقم"}
              </Link>
            </>
          )}
          <Link href="/premium" className={pathname === "/premium" ? "on" : ""} onClick={close}>
            👑 Premium
          </Link>
          {user && (
            <button onClick={logout} style={{ color: "#ff99b8" }}>
              🚪 تسجيل الخروج
            </button>
          )}

          <h4>التصنيفات</h4>
          <div className="cats">
            {CATS.map((c) => (
              <Link
                key={c}
                href={`/?cat=${encodeURIComponent(c)}`}
                className={pathname === "/" && cat === c ? "on" : ""}
                onClick={close}
              >
                {c}
              </Link>
            ))}
          </div>

          <div className="prem">
            <b>👑 Scarf Premium</b>
            <p>من 10 ج.م: بدون إعلانات، تاج، جودة أعلى</p>
            <Link href="/premium" className="btn s" style={{ width: "100%" }} onClick={close}>
              اعرف المزيد
            </Link>
          </div>
        </aside>

        <main className="content">{children}</main>
      </div>

      <nav className="bn" aria-label="التنقل السريع">
        <Link href="/" className={isHome ? "on" : ""}>
          <span className="ic">🏠</span>
          <span>الرئيسية</span>
        </Link>
        <Link href="/?type=series" className={pathname === "/" && type === "series" ? "on" : ""}>
          <span className="ic">📺</span>
          <span>المسلسلات</span>
        </Link>
        <Link href="/music" className={pathname === "/music" ? "on" : ""}>
          <span className="ic">🎵</span>
          <span>الموسيقى</span>
        </Link>
        <Link href="/premium#donate" className={pathname === "/premium" ? "on" : ""}>
          <span className="ic">💖</span>
          <span>تبرع</span>
        </Link>
        <Link href={user ? "/profile" : "/login"} className={pathname === "/profile" || pathname === "/login" ? "on" : ""}>
          <span className="ic">👤</span>
          <span>{user ? "ملفي" : "دخول"}</span>
        </Link>
      </nav>
    </>
  );
}

export default function AppShell(props) {
  return (
    <Suspense fallback={<main className="content">{props.children}</main>}>
      <ShellInner {...props} />
    </Suspense>
  );
}
