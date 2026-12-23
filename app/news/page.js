import { db } from "@/lib/db";
import NewsBoard from "@/components/NewsBoard";
import { getUser, can } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function News() {
  const u = await getUser();
  const manage = can(u, "news:manage");
  const items = await db.news.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "desc" }, take: 50 });
  return (<><h2>📣 أخبار Scarf</h2><p className="hint">الأخبار تنزل من الإدارة فقط.</p><NewsBoard items={JSON.parse(JSON.stringify(items))} admin={manage} /></>);
}
