import "./globals.css";
import AppShell from "@/components/AppShell";
import InstallProvider from "@/components/InstallProvider";
import MusicPlayer from "@/components/MusicPlayer";
import { getUser, isStaff, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { THEMES } from "@/lib/themes";

export const metadata = {
  title: "Scarf — Anime Dubbing Studio",
  description: "أنمي مدبلج بالعربية",
  appleWebApp: { title: "Scarf", capable: true, statusBarStyle: "black-translucent" },
};
export const viewport = { themeColor: "#07071a", viewportFit: "cover" };

export default async function Root({ children }) {
  const u = await getUser();
  const tier = tierOf(u);
  const vars = u && (isStaff(u) || tier >= 3) ? THEMES[u.theme]?.vars : undefined;
  const info = permissionsFor(u);
  const safeUser = u ? { id: u.id, name: u.name, photo: u.photo, role: info.role, roleLabel: u.adminTitle || info.label } : null;
  return (
    <html lang="ar" dir="rtl">
      <body style={vars}>
        <InstallProvider>
          <AppShell user={safeUser} isAdmin={info.isAdmin} canPanel={info.canPanel} tier={tier}>
            {children}
          </AppShell>
          <MusicPlayer />
        </InstallProvider>
      </body>
    </html>
  );
}
