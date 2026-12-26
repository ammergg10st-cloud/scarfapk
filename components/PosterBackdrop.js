"use client";
import { useEffect, useState } from "react";
import { extractPaletteFromPixels, isUsableImageSrc } from "@/lib/poster-color.mjs";

const memoryCache = new Map();
const VARS = ["--poster-bg", "--poster-card", "--poster-line", "--poster-glow", "--poster-glow2"];

function readStoredPalette(src) {
  if (memoryCache.has(src)) return memoryCache.get(src);
  if (typeof window === "undefined" || src.startsWith("data:")) return null;
  try {
    const raw = sessionStorage.getItem(`scarf_pc:${src}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.bg && parsed.glow) {
      memoryCache.set(src, parsed);
      return parsed;
    }
  } catch {}
  return null;
}

function storePalette(src, palette) {
  memoryCache.set(src, palette);
  if (typeof window === "undefined" || src.startsWith("data:")) return;
  try {
    sessionStorage.setItem(`scarf_pc:${src}`, JSON.stringify(palette));
  } catch {}
}

function applyPalette(palette) {
  const body = document.body;
  if (!body) return;
  body.classList.add("has-poster-bg");
  if (!palette) return;
  body.style.setProperty("--poster-bg", palette.bg);
  body.style.setProperty("--poster-card", palette.card);
  body.style.setProperty("--poster-line", palette.line);
  body.style.setProperty("--poster-glow", palette.glow);
  body.style.setProperty("--poster-glow2", palette.glow2);
}

function clearPalette() {
  const body = document.body;
  if (!body) return;
  body.classList.remove("has-poster-bg");
  for (const v of VARS) body.style.removeProperty(v);
}

function extractFromImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    const isRemote = /^https?:\/\//i.test(src) && !src.startsWith(window.location.origin);
    if (isRemote) img.crossOrigin = "anonymous";

    const timer = setTimeout(() => resolve(null), 5000);
    const done = (val) => {
      clearTimeout(timer);
      resolve(val);
    };

    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return done(null);
        ctx.drawImage(img, 0, 0, size, size);
        const pixels = ctx.getImageData(0, 0, size, size).data;
        done(extractPaletteFromPixels(pixels));
      } catch {
        // Cross-origin tainted canvas: blurred CSS backdrop will still mirror poster colors.
        done(null);
      }
    };
    img.onerror = () => done(null);
    img.src = src;
  });
}

export default function PosterBackdrop({ src = "", listenEvents = false }) {
  const initialSrc = isUsableImageSrc(src) ? src.trim() : "";
  const [activeSrc, setActiveSrc] = useState(initialSrc);
  const [hasPalette, setHasPalette] = useState(false);

  useEffect(() => {
    setActiveSrc(initialSrc);
  }, [initialSrc]);

  useEffect(() => {
    if (!listenEvents) return;
    const onTint = (e) => {
      const next = e?.detail?.src;
      if (isUsableImageSrc(next)) {
        const trimmed = next.trim();
        setActiveSrc((cur) => (cur === trimmed ? cur : trimmed));
      }
    };
    window.addEventListener("scarf-poster-tint", onTint);
    return () => window.removeEventListener("scarf-poster-tint", onTint);
  }, [listenEvents]);

  useEffect(() => {
    if (!activeSrc) {
      setHasPalette(false);
      clearPalette();
      return;
    }

    let cancelled = false;
    const cached = readStoredPalette(activeSrc);
    if (cached) {
      setHasPalette(true);
      applyPalette(cached);
    } else {
      // Activate blurred poster backdrop immediately while extracting dominant palette
      document.body.classList.add("has-poster-bg");
      extractFromImage(activeSrc).then((palette) => {
        if (cancelled) return;
        if (palette) {
          storePalette(activeSrc, palette);
          setHasPalette(true);
          applyPalette(palette);
        } else {
          setHasPalette(false);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [activeSrc]);

  useEffect(() => {
    return () => clearPalette();
  }, []);

  if (!activeSrc) return null;

  return (
    <div
      className={`poster-backdrop${hasPalette ? " has-palette" : ""}`}
      aria-hidden="true"
    >
      <div
        className="poster-backdrop-img"
        style={{ backgroundImage: `url("${activeSrc.replace(/["\\]/g, "\\$&")}")` }}
      />
      <div className="poster-backdrop-glow g1" />
      <div className="poster-backdrop-glow g2" />
      <div className="poster-backdrop-vignette" />
    </div>
  );
}
