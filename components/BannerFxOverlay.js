export default function BannerFxOverlay({ fx = "none", accent = "" }) {
  if (!fx || fx === "none") return null;
  return (
    <div
      aria-hidden="true"
      className={`bfx-layer bfx-${fx}`}
      style={accent ? { "--bfx-accent": accent } : undefined}
    />
  );
}
