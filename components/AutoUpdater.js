"use client";
import { useEffect, useRef, useState } from "react";

const CHECK_INTERVAL_MS = 60_000;
const CHUNK_RELOAD_KEY = "scarf_chunk_reload_ts";
const CHUNK_COOLDOWN_MS = 5 * 60_000;

async function clearCachesAndReload() {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map((r) => {
          try { r.waiting?.postMessage({ type: "SKIP_WAITING" }); } catch {}
          return r.update().catch(() => {});
        })
      );
    }
  } catch {}
  window.location.reload();
}

export default function AutoUpdater() {
  const [updateVer, setUpdateVer] = useState("");
  const baselineRef = useRef("");
  const checkingRef = useRef(false);

  useEffect(() => {
    // Clean any old ?_u= query parameter if left over from an earlier reload
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("_u")) {
        u.searchParams.delete("_u");
        window.history.replaceState({}, "", u.pathname + u.search + u.hash);
      }
    } catch {}

    let alive = true;

    async function checkVersion() {
      if (!alive || checkingRef.current) return;
      checkingRef.current = true;
      try {
        const r = await fetch(`/api/version?t=${Date.now()}`, { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json().catch(() => null);
        const serverVer = String(j?.version || "").trim();
        if (!serverVer) return;

        // ALWAYS baseline against the first live /api/version response so
        // build-time vs runtime env differences can NEVER trigger a reload loop.
        if (!baselineRef.current) {
          baselineRef.current = serverVer;
          return;
        }
        if (serverVer !== baselineRef.current) {
          setUpdateVer(serverVer);
        }
      } catch {} finally {
        checkingRef.current = false;
      }
    }

    const boot = setTimeout(checkVersion, 4000);
    const timer = setInterval(checkVersion, CHECK_INTERVAL_MS);

    const onVis = () => {
      if (document.visibilityState === "visible") checkVersion();
    };
    const onOnline = () => checkVersion();
    const onManual = () => checkVersion();

    window.addEventListener("online", onOnline);
    window.addEventListener("scarf-check-update", onManual);
    document.addEventListener("visibilitychange", onVis);

    // Safe one-shot recovery if a lazy chunk fails right after a Vercel deploy
    const onErr = (ev) => {
      const msg = String(ev?.message || ev?.reason?.message || "");
      if (!/ChunkLoadError|Loading chunk \d+ failed|Failed to fetch dynamically imported module/i.test(msg)) return;
      try {
        const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        if (Date.now() - last < CHUNK_COOLDOWN_MS) return;
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      } catch {
        return;
      }
      clearCachesAndReload();
    };
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);

    return () => {
      alive = false;
      clearTimeout(boot);
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("scarf-check-update", onManual);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
    };
  }, []);

  if (!updateVer) return null;

  return (
    <div className="upd-toast" role="status" aria-live="polite">
      <div className="upd-toast-ic">🚀</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>نزل تحديث جديد للتطبيق!</b>
        <span className="hint" style={{ display: "block", fontSize: 11.5 }}>
          اضغط «تحديث الآن» عشان تستلم آخر ميزات وإصلاحات Scarf
        </span>
      </div>
      <div className="row" style={{ margin: 0, gap: 5 }}>
        <button type="button" className="btn c s" onClick={clearCachesAndReload}>
          ↻ تحديث الآن
        </button>
        <button
          type="button"
          className="btn g s"
          style={{ padding: "4px 8px" }}
          onClick={() => setUpdateVer("")}
          aria-label="تأجيل"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
