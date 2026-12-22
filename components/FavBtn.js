"use client";
import { useState } from "react";
export default function FavBtn({ animeId, initial }) {
  const [f, setF] = useState(initial);
  return <button className="btn g" onClick={async () => { const r = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ animeId }) }); if (r.status === 401) return (location.href = "/login"); setF((await r.json()).fav); }}>{f ? "♥ في المفضلة" : "♡ أضف للمفضلة"}</button>;
}
