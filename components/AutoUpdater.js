"use client";
import { useEffect, useRef, useState } from "react";

const CLIENT_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "";
const CHECK_INTERVAL_MS = 30_000;
const RELOAD_KEY = "scarf_reloaded_meta";
const RELOAD_COOLDOWN_MS = 45_000;

function isUserBusy() {
  try {
    if (typeof window !== "undefined" && window.__scarfInVoice) return true;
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

function wasRecentlyReloadedFor(ver) {
  if (!ver || String(ver).startsWith("chunk-fix-")) return false;
  try {
    const raw = sessionStorage.getItem(RELOAD_KEY);
    if (!raw) return false;
    const meta = JSON.parse(raw);
    return meta?.ver === ver && Date.now() - Number(meta?.ts || 0) < RELOAD_COOLDOWN_MS;
  } catch {
    return false;
  }
}

async function purgeCachesAndReload(targetVersion) {
  try {
    sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ ver: targetVersion, ts: Date.now() }));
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
      await Promise.all(
        regs.map((r) => {
          try { r.waiting?.postMessage({ type: "SKIP_WAITING" }); } catch {}
          return r.update().catch(() => {});
        })
      );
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
  const baselineVerRef = useRef(CLIENT_VERSION);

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

    async function triggerUpdate(ver, forceManual = false) {
      if (!ver || reloadingRef.current) return;
      if (!forceManual && wasRecentlyReloadedFor(ver)) return;

      pendingRef.current = ver;
      if (!forceManual && isUserBusy()) {
        setNotice({ version: ver, auto: false });
        return;
      }

      reloadingRef.current = true;
      setNotice({ version: ver, auto: true });
      setTimeout(() => {
        purgeCachesAndReload(ver);
      }, 900);
    }

    async function checkVersion() {
      if (!alive) return;
      try {
        const r = await fetch(`/api/version?t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
        });
        if (!r.ok) return;
        const j = await r.json().catch(() => null);
        const serverVer = String(j?.version || "").trim();
        if (!serverVer) return;
        if (!baselineVerRef.current) {
          baselineVerRef.current = serverVer;
          return;
        }
        if (serverVer !== baselineVerRef.current) {
          await triggerUpdate(serverVer);
        }
      } catch {}
    }

    // Check right after mount, then every 30s, on tab return, bfcache restore, and reconnect
    const bootTimer = setTimeout(checkVersion, 2500);
    timer = setInterval(checkVersion, CHECK_INTERVAL_MS);

    const onVis = () => {
      if (document.visibilityState === "visible") checkVersion();
    };
    const onOnline = () => checkVersion();
    const onFocus = () => checkVersion();
    const onPageShow = (ev) => {
      if (ev.persisted) checkVersion();
    };
    const onManualCheck = () => checkVersion();

    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("scarf-check-update", onManualCheck);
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

    // Listen for Service Worker updates & activation messages
    let hadController = Boolean(navigator.serviceWorker?.controller);
    const onSwChange = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      checkVersion();
    };
    const onSwMsg = (ev) => {
      if (ev.data?.type === "SW_ACTIVATED") checkVersion();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", onSwChange);
      navigator.serviceWorker.addEventListener("message", onSwMsg);
      navigator.serviceWorker
        .getRegistration?.()
        .then((reg) => {
          if (!reg) return;
          reg.update().catch(() => {});
          if (reg.waiting) {
            try { reg.waiting.postMessage({ type: "SKIP_WAITING" }); } catch {}
          }
          reg.addEventListener?.("updatefound", () => {
            const nw = reg.installing;
            nw?.addEventListener("statechange", () => {
              if (nw.state === "installed" && navigator.serviceWorker.controller) {
                try { nw.postMessage({ type: "SKIP_WAITING" }); } catch {}
                checkVersion();
              }
            });
          });
        })
        .catch(() => {});
    }

    return () => {
      alive = false;
      clearTimeout(bootTimer);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("scarf-check-update", onManualCheck);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", onSwChange);
        navigator.serviceWorker.removeEventListener("message", onSwMsg);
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
          {notice.auto ? "جاري التحديث تلقائيًا الآن…" : "اضغط لتحديث التطبيق لما تخلص مشاهدتك أو مكالمتك"}
        </span>
      </div>
      {!notice.auto && (
        <div className="row" style={{ margin: 0, gap: 5 }}>
          <button
            type="button"
            className="btn c s"
            onClick={() => purgeCachesAndReload(notice.version || pendingRef.current)}
          >
            ↻ تحديث الآن
          </button>
          <button
            type="button"
            className="btn g s"
            style={{ padding: "4px 8px" }}
            onClick={() => setNotice(null)}
            aria-label="تأجيل"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
