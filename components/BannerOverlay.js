import { BANNER_DECOS } from "@/lib/themes";

export default function BannerOverlay({ decoKey = "", className = "", outside = false }) {
  const item = decoKey && decoKey !== "none" ? BANNER_DECOS[decoKey] : null;
  if (!item?.img) return null;
  const isFrame = Boolean(item.paid);
  const isStrip = item.fit === "100% auto";

  const extraStyle = isFrame
    ? { objectFit: "fill", objectPosition: "center" }
    : {
        objectPosition: item.pos || "center",
        objectFit: item.fit === "contain" ? "contain" : "cover",
        ...(isStrip
          ? {
              height: "auto",
              minHeight: "55%",
              maxHeight: "100%",
              top: (item.pos || "").startsWith("top") ? 0 : "auto",
              bottom: (item.pos || "").startsWith("bottom") ? 0 : "auto",
            }
          : {}),
      };

  return (
    <img
      src={item.img}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={
        "banner-deco-ov" +
        (outside ? " outside" : "") +
        (isFrame ? " is-frame" : "") +
        (className ? " " + className : "")
      }
      style={extraStyle}
    />
  );
}
