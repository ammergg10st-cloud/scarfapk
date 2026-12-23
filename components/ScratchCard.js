"use client";
import { useEffect, useRef, useState } from "react";

export default function ScratchCard({ children, label = "✨ اخربش هنا بيدك أو بالماوس", onReveal }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const checked = useRef(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const w = c.offsetWidth || 320;
    const h = c.offsetHeight || 126;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");

    // Holographic foil gradient (cyber cyan -> violet -> neon magenta -> solar gold)
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#00e5ff");
    g.addColorStop(0.35, "#7b2cff");
    g.addColorStop(0.7, "#ff2e93");
    g.addColorStop(1, "#ffc83d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle sparkle dots for foil texture
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(255,255,255,${(0.12 + Math.random() * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center prompt
    ctx.fillStyle = "rgba(7,7,26,0.55)";
    ctx.fillRect(26, h / 2 - 20, w - 52, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px Tahoma, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, w / 2, h / 2);
  }, [label]);

  function getPos(e) {
    const c = canvasRef.current;
    const r = c.getBoundingClientRect();
    const pt = e.touches ? e.touches[0] : e;
    return {
      x: ((pt.clientX - r.left) / r.width) * c.width,
      y: ((pt.clientY - r.top) / r.height) * c.height,
    };
  }

  function scratch(e) {
    if (!drawing.current || done) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    const { x, y } = getPos(e);
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    checked.current++;
    if (checked.current % 8 === 0) {
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      const step = 16;
      for (let i = 3; i < data.length; i += 4 * step) {
        if (data[i] < 128) clear++;
      }
      const ratio = clear / (data.length / (4 * step));
      if (ratio > 0.4) {
        setDone(true);
        onReveal?.();
      }
    }
  }

  return (
    <div className="scratch-wrap">
      <div className="scratch-under">{children}</div>
      <canvas
        ref={canvasRef}
        className={"scratch-canvas" + (done ? " done" : "")}
        onMouseDown={(e) => { drawing.current = true; scratch(e); }}
        onMouseMove={scratch}
        onMouseUp={() => { drawing.current = false; }}
        onMouseLeave={() => { drawing.current = false; }}
        onTouchStart={(e) => { drawing.current = true; scratch(e); }}
        onTouchMove={(e) => { e.preventDefault(); scratch(e); }}
        onTouchEnd={() => { drawing.current = false; }}
      />
    </div>
  );
}
