import Link from "next/link";
export default function Card({ a, sub }) {
  return (
    <Link href={`/anime/${a.id}`} className="card">
      <div className="cov" style={a.cover ? { backgroundImage: `url(${a.cover})` } : {}}>
        {a.cover ? "" : "🧣"}
      </div>
      <div className="i">
        <b>{a.title}</b>
        <br />
        <span className="hint">{sub || `${a.category} • ${a.status}`}</span>
      </div>
    </Link>
  );
}
