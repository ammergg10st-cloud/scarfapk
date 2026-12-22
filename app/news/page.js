import { db } from "@/lib/db";
import NewsBoard from "@/components/NewsBoard";
import { getUser, can } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function News() {
  const [items, u] = await Promise.all([db.news.findMany({ orderBy: { createdAt: "desc" }, take: 50 }), getUser()]);
  return (<><h2>📣 أخبار Scarf</h2><p className="hint">الأخبار تنزل من الإدارة فقط.</p><NewsBoard items={JSON.parse(JSON.stringify(items))} admin={can(u, "news:manage")} /></>);
}
