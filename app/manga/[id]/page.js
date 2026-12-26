import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";
import PosterBackdrop from "@/components/PosterBackdrop";

export const dynamic = "force-dynamic";

export default async function MangaDetail({ params, searchParams }) {
  const u = await getUser();
  const m = await db.manga.findUnique({
    where: { id: params.id },
    include: { chapters: { orderBy: { num: "asc" } } },
  });
  if (!m || (m.hidden && !can(u, "manga:manage"))) notFound();

  const activeId = searchParams?.ch || m.chapters[0]?.id;
  const active = m.chapters.find((c) => c.id === activeId);
  let pages = [];
  if (active) {
    try {
      pages = JSON.parse(active.pages || "[]");
    } catch {
      pages = [];
    }
  }

  return (
    <>
      <PosterBackdrop src={m.cover} />
      <Link href="/manga" className="btn g s">← العودة للمانجا</Link>
      <div className="box">
        <h1 style={{ margin: "0 0 4px" }}>{m.title}</h1>
        <p className="hint" style={{ margin: "0 0 8px" }}>
          {m.orig ? `${m.orig} • ` : ""}{m.category} • {m.status}
        </p>
        <p style={{ margin: 0 }}>{m.description || "الوصف سيُضاف قريبًا."}</p>
      </div>

      <div className="box">
        <h3 style={{ margin: "0 0 10px" }}>الفصول ({m.chapters.length})</h3>
        <div className="row">
          {m.chapters.map((c) => (
            <Link key={c.id} href={`/manga/${m.id}?ch=${c.id}`} className={"btn s " + (c.id === active?.id ? "p" : "g")}>
              فصل {c.num}{c.title ? `: ${c.title}` : ""}
            </Link>
          ))}
          {!m.chapters.length && <p className="hint">لا توجد فصول مضافة بعد.</p>}
        </div>
      </div>

      {active && pages.length > 0 && (
        <div className="box" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <h3 style={{ margin: "0 0 8px" }}>فصل {active.num}{active.title ? ` — ${active.title}` : ""}</h3>
          {pages.map((src, i) => (
            <img key={i} src={src} alt={`صفحة ${i + 1}`} style={{ maxWidth: "100%", borderRadius: 8 }} loading="lazy" />
          ))}
        </div>
      )}
    </>
  );
}
