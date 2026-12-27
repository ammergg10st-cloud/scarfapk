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
  const u = await getUser();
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
