import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";
import { parseCategories } from "@/lib/categories.mjs";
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

  const isPdf = Boolean(active && (active.hasChunks || active.pdfUrl));
  const pdfSrc = active?.hasChunks ? `/api/manga/chapters/file/${active.id}` : active?.pdfUrl || "";
  const isDrivePreview = /drive\.google\.com\/file\/d\//i.test(pdfSrc);
  const canDownloadPdf = Boolean(active?.hasChunks || (pdfSrc && !isDrivePreview));

  return (
    <>
      <PosterBackdrop src={m.cover} />

      {/* Manga Poster Hero Banner (like Anime!) */}
      <div className="anime-hero">
        {m.cover && (
          <div className="anime-hero-bg" style={{ backgroundImage: `url("${m.cover.replace(/["\\]/g, "\\$&")}")` }} aria-hidden="true" />
        )}
        <div className="anime-hero-shade" aria-hidden="true" />
        <div className="anime-hero-inner">
          <div className="anime-poster">
            {m.cover ? <img src={m.cover} alt={m.title} /> : <span>📚</span>}
          </div>
          <div className="anime-meta">
            <div className="row" style={{ margin: 0, gap: 6 }}>
              {parseCategories(m.category).map((c) => (
                <span key={c} className="tag ok">{c}</span>
              ))}
              <span className="tag gold">{m.status}</span>
              {m.hidden && <span className="tag bad">مخفي</span>}
            </div>
            <h1 style={{ margin: "6px 0 2px", fontSize: "clamp(22px,4vw,32px)", lineHeight: 1.25 }}>{m.title}</h1>
            {m.orig && <p className="hint" style={{ margin: 0, fontSize: 13 }}>{m.orig}</p>}
            <p style={{ margin: "8px 0 0", lineHeight: 1.75, fontSize: 14, color: "#ecebff" }}>
              {m.description || "الوصف سيُضاف قريبًا."}
            </p>
            <div className="row" style={{ marginTop: 12, marginBottom: 0 }}>
              <Link href="/manga" className="btn g s">📚 كل المانجا</Link>
              {can(u, "manga:manage") && (
                <Link href="/admin?tab=manga" className="btn c s">✏ تعديل / إضافة فصل</Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chapters Selector */}
      <div className="box">
        <h3 style={{ margin: "0 0 10px" }}>📖 الفصول ({m.chapters.length})</h3>
        <div className="row">
          {m.chapters.map((c) => {
            const cIsPdf = Boolean(c.hasChunks || c.pdfUrl);
            let pgCount = 0;
            if (!cIsPdf) {
              try { pgCount = JSON.parse(c.pages || "[]").length; } catch {}
            }
            return (
              <Link
                key={c.id}
                href={`/manga/${m.id}?ch=${c.id}`}
                className={"btn s " + (c.id === active?.id ? "p" : "g")}
              >
                {cIsPdf ? "📄 " : "🖼 "}فصل {c.num}{c.title ? `: ${c.title}` : ""}
                <small style={{ opacity: 0.8 }}>{cIsPdf ? " (PDF)" : pgCount ? ` (${pgCount} ص)` : ""}</small>
              </Link>
            );
          })}
          {!m.chapters.length && <p className="hint" style={{ margin: 0 }}>لا توجد فصول مضافة بعد.</p>}
        </div>
      </div>

      {/* PDF Reader */}
      {active && isPdf && (
        <div className="box">
          <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>📄 فصل {active.num}{active.title ? ` — ${active.title}` : ""}</h3>
            <div className="row" style={{ margin: 0, gap: 6 }}>
              <a href={pdfSrc} target="_blank" rel="noopener noreferrer" className="btn c s">
                ↗ فتح الـ PDF كامل
              </a>
              {canDownloadPdf && (
                <a
                  href={active.hasChunks ? `${pdfSrc}?download=1` : pdfSrc}
                  download={`${m.title}-ch${active.num}.pdf`}
                  className="btn g s"
                >
                  ⬇ تحميل PDF
                </a>
              )}
            </div>
          </div>
          <iframe
            src={pdfSrc}
            title={`${m.title} - فصل ${active.num}`}
            className="manga-pdf-frame"
            allow="fullscreen"
          />
          <p className="hint" style={{ margin: "8px 0 0", fontSize: 12 }}>
            لو ملف الـ PDF لم يظهر داخل الصفحة على الموبايل، اضغط زر <b>«↗ فتح الـ PDF كامل»</b> بالأعلى.
          </p>
        </div>
      )}

      {/* Separate Images Reader */}
      {active && !isPdf && pages.length > 0 && (
        <div className="box" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <h3 style={{ margin: "0 0 4px" }}>فصل {active.num}{active.title ? ` — ${active.title}` : ""} ({pages.length} صفحة)</h3>
          {pages.map((src, i) => (
            <a key={i} href={src} target="_blank" rel="noopener noreferrer" style={{ width: "100%", display: "flex", justifyContent: "center" }}>
              <img src={src} alt={`صفحة ${i + 1}`} style={{ maxWidth: "100%", borderRadius: 8 }} loading="lazy" />
            </a>
          ))}
        </div>
      )}
    </>
  );
}
