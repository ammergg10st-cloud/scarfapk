"use client";
import { useEffect, useRef, useState } from "react";

const CLIENT_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "";
const CHECK_INTERVAL_MS = 60_000;
const RELOAD_KEY = "scarf_reloaded_ver";

function isUserBusy() {
  try {
    const active = document.activeElement;
    if (active && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName)) {
      if (String(active.value || "").trim().length > 0) return true;
    }
    const vids = document.querySelectorAll("video");
    for (const v of vids) {
      if (!v.paused && !v.ended && v.readyState > 2) return true;
    }
  } catch {}
  return false;
}

async function purgeCachesAndReload(targetVersion) {
  try {
    if (targetVersion) sessionStorage.setItem(RELOAD_KEY, targetVersion);
  } catch {}
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {}
  // Bust any proxy/browser HTML cache cleanly
  const url = new URL(window.location.href);
  url.searchParams.set("_u", String(Date.now()));
  window.location.replace(url.toString());
}

export default function AutoUpdater() {
  const [notice, setNotice] = useState(null); // { version, auto }
  const pendingRef = useRef("");
  const reloadingRef = useRef(false);

  useEffect(() => {
    // Remove transient ?_u= cache-bust parameter after auto-reload so URL stays clean
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("_u")) {
        u.searchParams.delete("_u");
        window.history.replaceState({}, "", u.pathname + u.search + u.hash);
      }
    } catch {}

    let timer = null;
    let alive = true;

    async function triggerUpdate(ver) {
      if (!ver || reloadingRef.current) return;
      try {
        if (sessionStorage.getItem(RELOAD_KEY) === ver) return;
      } catch {}

      pendingRef.current = ver;
      if (isUserBusy()) {
        setNotice({ version: ver, auto: false });
        return;
      }

      reloadingRef.current = true;
      setNotice({ version: ver, auto: true });
      setTimeout(() => {
        purgeCachesAndReload(ver);
      }, 1100);
    }

    async function checkVersion() {
      if (!alive || !CLIENT_VERSION) return;
      try {
        const r = await fetch(`/api/version?t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!r.ok) return;
        const j = await r.json().catch(() => null);
        const serverVer = String(j?.version || "").trim();
        if (serverVer && serverVer !== CLIENT_VERSION) {
          await triggerUpdate(serverVer);
        }
      } catch {}
    }

    // Check shortly after mount, then every 60s, on tab return, and on reconnect
    const bootTimer = setTimeout(checkVersion, 4000);
    timer = setInterval(checkVersion, CHECK_INTERVAL_MS);

    const onVis = () => {
      if (document.visibilityState === "visible") checkVersion();
    };
    const onOnline = () => checkVersion();
    const onFocus = () => checkVersion();
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVis);

    // Recover automatically from stale Next.js chunk errors after a deploy
    const onErr = (ev) => {
      const msg = String(ev?.message || ev?.reason?.message || "");
      if (/ChunkLoadError|Loading chunk \d+ failed|Failed to fetch dynamically imported module/i.test(msg)) {
        triggerUpdate("chunk-fix-" + Date.now());
      }
    };
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);

    // Listen for Service Worker updates (controllerchange)
    let hadController = Boolean(navigator.serviceWorker?.controller);
    const onSwChange = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      checkVersion();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", onSwChange);
      navigator.serviceWorker.getRegistration?.().then((reg) => reg?.update().catch(() => {})).catch(() => {});
    }

    return () => {
      alive = false;
      clearTimeout(bootTimer);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", onSwChange);
      }
    };
  }, []);

  if (!notice) return null;

  return (
    <div className="upd-toast" role="status" aria-live="polite">
      <div className="upd-toast-ic">🚀</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{notice.auto ? "نزل تحديث جديد!" : "يتوفر تحديث جديد للتطبيق"}</b>
        <span className="hint" style={{ display: "block", fontSize: 11.5 }}>
          {notice.auto ? "جاري التحديث تلقائيًا الآن…" : "اضغط لتحديث التطبيق بدون ما يقطع مشاهدتك"}
        </span>
      </div>
      {!notice.auto && (
        <button
          type="button"
          className="btn c s"
          onClick={() => purgeCachesAndReload(notice.version || pendingRef.current)}
        >
          ↻ تحديث الآن
        </button>
      )}
    </div>
  );
}
