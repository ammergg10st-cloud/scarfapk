import "./globals.css";
import AppShell from "@/components/AppShell";
import InstallProvider from "@/components/InstallProvider";
import MusicPlayer from "@/components/MusicPlayer";
import { getUser, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks } from "@/lib/perks.mjs";
import { THEMES } from "@/lib/themes";
import { getDiscordForUser } from "@/lib/settings";

export const metadata = {
  title: "Scarf — Anime Dubbing Studio",
  description: "أنمي مدبلج بالعربية",
  appleWebApp: { title: "Scarf", capable: true, statusBarStyle: "black-translucent" },
};
export const viewport = { themeColor: "#07071a", viewportFit: "cover" };

export const dynamic = "force-dynamic";

export default async function Root({ children }) {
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
    <html lang="ar" dir="rtl" data-theme={themeKey}>
      <body style={vars}>
        <InstallProvider>
          <AppShell user={safeUser} isAdmin={info.isAdmin} canPanel={info.canPanel} tier={tier} discord={discord}>
            {children}
          </AppShell>
          <MusicPlayer />
        </InstallProvider>
      </body>
    </html>
  );
}
