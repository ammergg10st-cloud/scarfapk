"use client";
import { useEffect, useState } from "react";
export default function Reg() {
  const [p, setP] = useState(null);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
    const h = (e) => { e.preventDefault(); setP(e); };
    window.addEventListener("beforeinstallprompt", h);
    window.addEventListener("appinstalled", () => setP(null));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (!p) return null;
  // زر تثبيت مباشر بضغطة واحدة (يظهر عندما يدعم المتصفح التثبيت)
  return <button className="btn p" style={{ position: "fixed", bottom: 16, insetInlineStart: 16, zIndex: 50 }} onClick={async () => { p.prompt(); await p.userChoice; setP(null); }}>⬇ تثبيت التطبيق</button>;
}
