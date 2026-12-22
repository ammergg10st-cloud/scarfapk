"use client";
import { useEffect } from "react";
const T = (adId, type) => fetch("/api/ads/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adId, type }) }).catch(() => {});
export default function AdBanner({ ad }) {
  useEffect(() => { if (ad) T(ad.id, "view"); }, [ad?.id]);
  if (!ad) return null;
  return (<div className="box" style={{ padding: 0, overflow: "hidden", cursor: "pointer", position: "relative" }} onClick={() => { T(ad.id, "click"); window.open(ad.url, "_blank", "noopener"); }}>
    <span className="hint" style={{ position: "absolute", top: 6, insetInlineStart: 8, background: "#000b", padding: "0 8px", borderRadius: 8 }}>إعلان</span>
    {ad.img && <img src={ad.img} alt="" style={{ width: "100%", maxHeight: 150, objectFit: "cover", display: "block" }} />}<div style={{ padding: 10 }}><b>{ad.title}</b></div></div>);
}
