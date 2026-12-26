"use client";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import NotifBell from "./NotifBell";
import ScarfIcon from "./ScarfIcon";
import { CATEGORIES } from "@/lib/categories.mjs";

const CATS = CATEGORIES;

function DiscordSvg({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

function ShellInner({ user, isAdmin, canPanel, tier, discord, children }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(params.get("q") || "");
  const [liveDiscord, setLiveDiscord] = useState(discord || null);

  useEffect(() => {
    setLiveDiscord(discord || null);
  }, [discord?.url, discord?.label]);

  useEffect(() => {
    const onDiscord = (e) => setLiveDiscord(e.detail || null);
    window.addEventListener("scarf-discord-updated", onDiscord);

    const refreshDiscord = async () => {
      try {
        const r = await fetch("/api/settings/discord", { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json().catch(() => null);
        if (!j) return;
        const isVis = "visible" in j ? Boolean(j.visible) : Boolean(j.enabled && j.url);
        setLiveDiscord(isVis && j.url ? { url: j.url, label: j.label || "ديسكورد التيم" } : null);
      } catch {}
    };

    const onVis = () => {
      if (document.visibilityState === "visible") refreshDiscord();
    };
    window.addEventListener("focus", refreshDiscord);
    document.addEventListener("visibilitychange", onVis);
    const timer = setInterval(refreshDiscord, 20000);

    return () => {
      window.removeEventListener("scarf-discord-updated", onDiscord);
      window.removeEventListener("focus", refreshDiscord);
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    fetch("/api/settings/discord", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) {
          const isVis = "visible" in j ? Boolean(j.visible) : Boolean(j.enabled && j.url);
          setLiveDiscord(isVis && j.url ? { url: j.url, label: j.label || "ديسكورد التيم" } : null);
        }
      })
      .catch(() => {});
  }, [pathname, user?.id]);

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
        <Link href="/" className="brand no-sel" onClick={close} onMouseDown={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()} aria-label="Scarf">
          <ScarfIcon size={38} sound />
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
          {liveDiscord?.url && (
            <a
              href={liveDiscord.url}
              target="_blank"
              rel="noopener noreferrer"
              className="discord-btn"
              title={liveDiscord.label || "ديسكورد التيم"}
              aria-label={liveDiscord.label || "ديسكورد التيم"}
            >
              <DiscordSvg size={19} />
            </a>
          )}
          <NotifBell signedIn={!!user} />
          <Link href="/premium#donate" className="don no-sel" title="ادعم Scarf" aria-label="تبرع">
            💖
          </Link>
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
          {liveDiscord?.url && (
            <a href={liveDiscord.url} target="_blank" rel="noopener noreferrer" onClick={close} style={{ color: "#98a4ff" }}>
              <DiscordSvg size={16} /> <span>{liveDiscord.label || "ديسكورد التيم"}</span>
            </a>
          )}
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
