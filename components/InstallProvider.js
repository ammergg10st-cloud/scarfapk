"use client";
import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import ScarfIcon from "./ScarfIcon";

const InstallCtx = createContext({
  canInstall: false,
  installed: false,
  platform: "pc",
  triggerInstall: async () => {},
  openModal: () => {},
});

export const useInstall = () => useContext(InstallCtx);

function detectPlatform() {
  if (typeof navigator === "undefined") return "pc";
  const ua = navigator.userAgent || "";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  if (/macintosh|mac os x/i.test(ua)) return "mac";
  return "windows";
}

export default function InstallProvider({ children }) {
  const [promptEvt, setPromptEvt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("windows");
  const [modal, setModal] = useState(false);

  useEffect(() => {
    setPlatform(detectPlatform());
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    }
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (standalone) setInstalled(true);

    const onPrompt = (e) => {
      e.preventDefault();
      setPromptEvt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvt(null);
      setModal(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function triggerInstall() {
    if (promptEvt) {
      promptEvt.prompt();
      const res = await promptEvt.userChoice.catch(() => null);
      if (res?.outcome === "accepted") {
        setInstalled(true);
        setModal(false);
      }
      setPromptEvt(null);
      return;
    }
    setModal(true);
  }

  return (
    <InstallCtx.Provider
      value={{
        canInstall: !!promptEvt,
        installed,
        platform,
        triggerInstall,
        openModal: () => setModal(true),
      }}
    >
      {children}
      {modal && (
        <div className="modal-bg" onClick={() => setModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
              <ScarfIcon size={76} />
            </div>
            <h2 style={{ margin: "4px 0 8px" }}>تثبيت تطبيق Scarf</h2>
            {installed ? (
              <p className="tag ok">✔ التطبيق مثبّت بالفعل على جهازك</p>
            ) : promptEvt ? (
              <>
                <p className="hint">اضغط الزر التالي لتثبيت Scarf كتطبيق مستقل على جهازك.</p>
                <button className="btn p" style={{ width: "100%", margin: "10px 0" }} onClick={triggerInstall}>
                  ⬇ تثبيت الآن
                </button>
              </>
            ) : platform === "ios" ? (
              <ol className="dl-steps" style={{ textAlign: "start", margin: "12px 0" }}>
                <li>افتح الموقع في متصفح <b>Safari</b>.</li>
                <li>اضغط زر المشاركة <b>⬆ (Share)</b> في الأسفل.</li>
                <li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b> (Add to Home Screen).</li>
                <li>اضغط <b>إضافة</b> — سيظهر تطبيق Scarf على شاشتك.</li>
              </ol>
            ) : platform === "android" ? (
              <ol className="dl-steps" style={{ textAlign: "start", margin: "12px 0" }}>
                <li>افتح الرابط في متصفح <b>Chrome</b>.</li>
                <li>اضغط القائمة <b>⋮</b> في أعلى الشاشة.</li>
                <li>اختر <b>«تثبيت التطبيق»</b> أو <b>«الإضافة إلى الشاشة الرئيسية»</b>.</li>
              </ol>
            ) : (
              <div style={{ textAlign: "start", margin: "12px 0" }}>
                <p className="hint" style={{ marginTop: 0 }}>
                  في <b>Chrome</b> أو <b>Edge</b>: اضغط أيقونة التثبيت في شريط العنوان، أو افتح القائمة <b>⋮</b> ثم <b>«تثبيت Scarf»</b>.
                </p>
                <p className="hint" style={{ marginBottom: 0 }}>
                  لتحميل ملفات التثبيت المباشرة (<b>EXE</b> للويندوز / <b>APK</b> للأندرويد) زر صفحة التحميل.
                </p>
              </div>
            )}
            <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
              <Link className="btn g s" href="/download" onClick={() => setModal(false)}>
                صفحة التحميل الكاملة
              </Link>
              <button className="btn p s" onClick={() => setModal(false)}>
                حسناً
              </button>
            </div>
          </div>
        </div>
      )}
    </InstallCtx.Provider>
  );
}
