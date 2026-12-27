export default function BannerFxOverlay({ fx = "none", accent = "" }) {
  if (!fx || fx === "none") return null;
  const style = accent ? { "--bfx-accent": accent } : undefined;

  if (fx === "toji_curse") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-toji_curse" style={style}>
        <i className="bfx-toji-aura" />
        <i className="bfx-toji-slash s1" />
        <i className="bfx-toji-slash s2" />
        <span className="bfx-toji-kanji k1">伏黒</span>
        <span className="bfx-toji-kanji k2">甚爾</span>
        <span className="bfx-toji-tag">1/1</span>
        <i className="bfx-toji-chain c1" />
        <i className="bfx-toji-chain c2" />
        <i className="bfx-toji-sparks" />
      </div>
    );
  }

  if (fx === "gojo_void") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-gojo_void" style={style}>
        <i className="bfx-void-ring r1" />
        <i className="bfx-void-ring r2" />
        <i className="bfx-void-stars" />
        <span className="bfx-void-glyph">∞</span>
      </div>
    );
  }

  if (fx === "sukuna_shrine") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-sukuna_shrine" style={style}>
        <i className="bfx-shrine-moon" />
        <i className="bfx-shrine-slash s1" />
        <i className="bfx-shrine-slash s2" />
        <i className="bfx-shrine-slash s3" />
        <i className="bfx-embers" style={{ position: "absolute", inset: 0 }} />
      </div>
    );
  }

  if (fx === "jojo_menacing") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-jojo_menacing" style={style}>
        <span className="bfx-go g1">ゴ</span>
        <span className="bfx-go g2">ゴ</span>
        <span className="bfx-go g3">ゴ</span>
        <span className="bfx-go g4">ゴ</span>
        <span className="bfx-go g5">ゴ</span>
      </div>
    );
  }

  if (fx === "getsuga") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-getsuga" style={style}>
        <i className="bfx-getsuga-wave" />
        <i className="bfx-getsuga-wave w2" />
      </div>
    );
  }

  if (fx === "sun_breathing") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-sun_breathing" style={style}>
        <i className="bfx-sun-arc" />
        <i className="bfx-sun-glow" />
      </div>
    );
  }

  if (fx === "water_breathing") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-water_breathing" style={style}>
        <i className="bfx-water-wave w1" />
        <i className="bfx-water-wave w2" />
        <i className="bfx-water-foam" />
      </div>
    );
  }

  if (fx === "titan_bolt") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-titan_bolt" style={style}>
        <i className="bfx-tbolt b1" />
        <i className="bfx-tbolt b2" />
        <i className="bfx-tflash" />
      </div>
    );
  }

  if (fx === "shadow_arise") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-shadow_arise" style={style}>
        <i className="bfx-shadow-mist" />
        <i className="bfx-shadow-eyes" />
      </div>
    );
  }

  if (fx === "sharingan_mist") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-sharingan_mist" style={style}>
        <i className="bfx-sh-ring" />
        <i className="bfx-sh-mist" />
      </div>
    );
  }

  if (fx === "sakura_storm") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-sakura_storm" style={style}>
        <i className="bfx-sak-layer l1" />
        <i className="bfx-sak-layer l2" />
      </div>
    );
  }

  if (fx === "speed_lines") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-speed_lines" style={style}>
        <i className="bfx-speed-spin" />
      </div>
    );
  }

  if (fx === "neon_city") {
    return (
      <div aria-hidden="true" className="bfx-layer bfx-neon_city" style={style}>
        <i className="bfx-city-sun" />
        <i className="bfx-city-grid" />
      </div>
    );
  }

  return <div aria-hidden="true" className={`bfx-layer bfx-${fx}`} style={style} />;
}
