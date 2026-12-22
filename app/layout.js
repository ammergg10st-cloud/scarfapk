import "./globals.css";
import AppShell from "@/components/AppShell";
import InstallProvider from "@/components/InstallProvider";
import MusicPlayer from "@/components/MusicPlayer";
import { getUser, isAdmin, tierOf } from "@/lib/auth";
import { THEMES } from "@/lib/themes";

export const metadata = {
  title: "Scarf — Anime Dubbing Studio",
  description: "أنمي مدبلج بالعربية",
  appleWebApp: { title: "Scarf", capable: true, statusBarStyle: "black-translucent" },
};
export const viewport = { themeColor: "#14081a", viewportFit: "cover" };

export default async function Root({ children }) {
  const u = await getUser();
  const tier = tierOf(u);
  const vars = u && tier >= 3 ? THEMES[u.theme]?.vars : undefined;
  const safeUser = u ? { id: u.id, name: u.name, photo: u.photo } : null;
  return (
    <html lang="ar" dir="rtl">
      <body style={vars}>
        <InstallProvider>
          <AppShell user={safeUser} isAdmin={isAdmin(u)} tier={tier}>
            {children}
          </AppShell>
          <MusicPlayer />
        </InstallProvider>
      </body>
    </html>
  );
}
