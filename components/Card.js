import Link from "next/link";
export default function Card({ a, sub, lang = "ar" }) {
  const parts = Number(a._partsCount || 1);
  return (
    <Link href={`/anime/${a.id}`} className="card">
      <div className="cov" style={a.cover ? { backgroundImage: `url(${a.cover})` } : {}}>
        {a.cover ? "" : "🧣"}
        {parts > 1 && (
          <span className="parts-badge">
            {parts} {lang === "en" ? "Parts" : "أجزاء"}
          </span>
        )}
      </div>
      <div className="i">
        <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.title}</b>
        <span className="hint">{sub || `${a.category} • ${a.status}`}</span>
      </div>
    </Link>
  );
}
