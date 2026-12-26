"use client";
import { useEffect, useState } from "react";

export default function CountdownTimer({ targetIso }) {
  const [left, setLeft] = useState(null);

  useEffect(() => {
    if (!targetIso) return;
    const calc = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) return setLeft({ d: 0, h: 0, m: 0, s: 0, done: true });
      const d = Math.floor(diff / 86400e3);
      const h = Math.floor((diff % 86400e3) / 3600e3);
      const m = Math.floor((diff % 3600e3) / 60e3);
      const s = Math.floor((diff % 60e3) / 1000);
      setLeft({ d, h, m, s, done: false });
    };
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  if (!left) return null;
  if (left.done) {
    return <span className="tag ok" style={{ fontSize: 13 }}>🎉 حان موعد العرض الآن!</span>;
  }

  return (
    <div className="cd-grid" dir="ltr">
      <div><b>{String(left.d).padStart(2, "0")}</b><span>يوم</span></div>
      <div><b>{String(left.h).padStart(2, "0")}</b><span>ساعة</span></div>
      <div><b>{String(left.m).padStart(2, "0")}</b><span>دقيقة</span></div>
      <div><b>{String(left.s).padStart(2, "0")}</b><span>ثانية</span></div>
    </div>
  );
}
