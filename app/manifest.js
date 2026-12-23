export default function manifest() {
  return {
    id: "/",
    name: "Scarf — Anime Dubbing Studio",
    short_name: "Scarf",
    description: "أنمي مدبلج بالعربية — منصة Scarf لمشاهدة الأنمي المدبلج والموسيقى",
    lang: "ar",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#07071a",
    theme_color: "#00e5ff",
    categories: ["entertainment", "video"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "أحدث الحلقات", url: "/?sort=latest", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "المفضلة", url: "/favorites", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "الموسيقى", url: "/music", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
