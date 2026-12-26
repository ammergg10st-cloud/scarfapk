import { FRAMES } from "@/lib/themes";

export default function AvatarFrame({
  src = "",
  name = "S",
  frameKey = "default",
  size = 96,
  className = "",
  style = undefined,
}) {
  const frame = FRAMES[frameKey] || FRAMES.default;
  const hasImg = Boolean(frame.img);
  const scale = Number(frame.scale || 1.3);
  const initial = (name || "S").trim().slice(0, 1).toUpperCase();

  return (
    <div
      className={`av-deco ${className}`.trim()}
      style={{
        width: size,
        height: size,
        ...style,
      }}
    >
      <div
        className="pav av-deco-inner"
        style={{
          width: size,
          height: size,
          fontSize: Math.max(16, Math.round(size * 0.38)),
          border: hasImg ? "2px solid transparent" : frame.style,
          boxShadow: frame.shadow,
        }}
      >
        {src ? <img src={src} alt={name || ""} draggable={false} /> : initial}
      </div>
      {hasImg && (
        <img
          src={frame.img}
          alt={frame.n}
          className="av-deco-ov"
          style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
          draggable={false}
        />
      )}
    </div>
  );
}
