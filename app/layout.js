import { cookies } from "next/headers";
import "./globals.css";
import AppShell from "@/components/AppShell";
import InstallProvider from "@/components/InstallProvider";
import LangProvider from "@/components/LangProvider";
import ConfirmProvider from "@/components/ConfirmProvider";
import AutoUpdater from "@/components/AutoUpdater";
import MusicPlayer from "@/components/MusicPlayer";
import { getUser, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks } from "@/lib/perks.mjs";
import { THEMES } from "@/lib/themes";
import { getDiscordForUser } from "@/lib/settings";
import { normalizeLang } from "@/lib/i18n.mjs";

export const metadata = {
  title: "Scarf — Anime Dubbing Studio",
  description: "أنمي مدبلج بالعربية • Arabic Dubbed Anime",
  appleWebApp: { title: "Scarf", capable: true, statusBarStyle: "black-translucent" },
};
export const viewport = { themeColor: "#07071a", viewportFit: "cover" };

export const dynamic = "force-dynamic";

export default async function Root({ children }) {
  const cookieStore = cookies();
  const lang = normalizeLang(cookieStore.get("scarf_lang")?.value);

  let u = null;
  let dbErr = null;
  try {
    u = await getUser();
  } catch (e) {
    console.error("ROOT_DB_ERROR", e?.code || "", e?.message || e);
    dbErr = e;
  }

  if (dbErr) {
    const code = dbErr?.code ? ` (${dbErr.code})` : "";
    return (
      <html lang={lang} dir={lang === "en" ? "ltr" : "rtl"} data-theme="default">
        <body style={{ background: "#07071a", color: "#fff", margin: 0, padding: 20, fontFamily: "system-ui, sans-serif" }}>
          <div style={{ maxWidth: 480, margin: "12vh auto 0", padding: 24, borderRadius: 20, background: "#12102c", border: "1.5px solid #00e5ff66", textAlign: "center", boxShadow: "0 20px 60px #000a" }}>
            <div style={{ fontSize: 52, marginBottom: 10 }}>🛠️</div>
            <h2 style={{ margin: "0 0 8px", fontSize: 22 }}>
              {lang === "en" ? "Database temporarily unavailable" : "قاعدة البيانات مش متاحة حاليًا"}
            </h2>
            <p style={{ color: "#c2c5e6", fontSize: 14, lineHeight: 1.7, margin: "0 0 14px" }}>
              {lang === "en"
                ? `Could not connect to PostgreSQL${code}. Please check Neon status or try again shortly.`
                : `تعذّر الاتصال بقاعدة البيانات (Neon PostgreSQL)${code}. لو أنت صاحب الموقع: افتح لوحة Neon وتأكد إن القاعدة Active ومش خلصت الباقة/المساحة، وبعدين اضغط إعادة المحاولة.`}
            </p>
            <a
              href="/"
              style={{ display: "inline-block", padding: "10px 22px", borderRadius: 12, background: "linear-gradient(135deg,#ff2e93,#7b2cff)", color: "#fff", fontWeight: 800, textDecoration: "none", fontSize: 14 }}
            >
              {lang === "en" ? "↻ Try Again" : "↻ إعادة المحاولة"}
            </a>
          </div>
        </body>
      </html>
    );
  }

  const tier = tierOf(u);
  const perks = profilePerks(u, tier);
  const themeKey = u && perks.themes.includes(u.theme) ? u.theme : "default";
  const vars = THEMES[themeKey]?.vars || undefined;
  const info = permissionsFor(u);
  const discord = await getDiscordForUser(u);
  const safeUser = u
    ? {
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: u.emailVerified !== false,
        photo: u.photo,
        role: info.role,
        roleLabel: (perks.canCustomTitle && u.adminTitle) || info.label,
      }
    : null;
  return (
    <html lang={lang} dir={lang === "en" ? "ltr" : "rtl"} data-theme={themeKey}>
      <body style={vars}>
        <LangProvider initialLang={lang}>
          <ConfirmProvider>
            <InstallProvider>
              <AppShell user={safeUser} isAdmin={info.isAdmin} canPanel={info.canPanel} tier={tier} discord={discord}>
                {children}
              </AppShell>
              <MusicPlayer />
              <AutoUpdater />
            </InstallProvider>
          </ConfirmProvider>
        </LangProvider>
      </body>
    </html>
  );
}
