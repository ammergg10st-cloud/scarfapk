import Link from "next/link";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MangaPage() {
  const u = await getUser();
  const list = await db.manga.findMany({
    where: can(u, "manga:manage") ? {} : { hidden: false },
    orderBy: { createdAt: "desc" },
    include: { chapters: { orderBy: { num: "asc" } } },
  });

  return (
    <>
      <div className="sec-h">
        <h2>📚 المانجا</h2>
        {can(u, "manga:manage") && (
          <Link href="/admin" className="btn p s">
            + إضافة مانجا أو فصل
          </Link>
        )}
      </div>
      <div className="grid">
        {list.map((m) => (
          <Link key={m.id} href={`/manga/${m.id}`} className="card">
            <div className="cov" style={m.cover ? { backgroundImage: `url(${m.cover})` } : {}}>
              {m.cover ? "" : "📚"}
            </div>
            <div className="i">
              <b>{m.title}</b>
              <br />
              <span className="hint">
                {m.category} • {m.chapters.length} فصل
              </span>
            </div>
          </Link>
        ))}
        {!list.length && <p className="hint">لا توجد مانجا مضافة بعد.</p>}
      </div>
    </>
  );
}
