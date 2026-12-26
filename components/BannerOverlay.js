import { BANNER_DECOS } from "@/lib/themes";

export default function BannerOverlay({ decoKey = "", className = "" }) {
  const item = decoKey && decoKey !== "none" ? BANNER_DECOS[decoKey] : null;
  if (!item?.img) return null;
  return (
    <img
      src={item.img}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={"banner-deco-ov " + className}
      style={{
        objectPosition: item.pos || "center",
        objectFit: item.fit === "contain" ? "contain" : item.fit === "100% auto" ? "cover" : "cover",
        ...(item.fit === "100% auto"
          ? {
              height: "auto",
              minHeight: "55%",
              maxHeight: "100%",
              top: (item.pos || "").startsWith("top") ? 0 : "auto",
              bottom: (item.pos || "").startsWith("bottom") ? 0 : "auto",
            }
          : {}),
      }}
    />
  );
}
