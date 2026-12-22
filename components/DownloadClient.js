"use client";
import { useEffect, useState } from "react";
import { useInstall } from "./InstallProvider";

export default function DownloadClient({ apkUrl, exeUrl }) {
  const { canInstall, installed, platform, triggerInstall } = useInstall();
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(origin || window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <div style={{ maxWidth: 960, margin: "0 auto" }}>
      <div className="box" style={{ textAlign: "center", padding: "28px 20px", background: "linear-gradient(160deg,#2d0c30,#1b0a1f)" }}>
        <img
          src="/icons/icon-192.png"
          alt="Scarf"
          style={{ width: 92, borderRadius: "22%", boxShadow: "0 10px 30px #e0245e66", marginBottom: 10 }}
        />
        <h1 style={{ margin: "4px 0 6px" }}>تحميل تطبيق Scarf</h1>
        <p className="hint" style={{ maxWidth: 520, margin: "0 auto 14px" }}>
          ثبّت Scarf كتطبيق مستقل على الكمبيوتر أو الهاتف بأيقونته الخاصة وبدون شريط المتصفح.
        </p>

        <div className="row" style={{ justifyContent: "center" }}>
          {installed ? (
            <span className="tag ok">✔ التطبيق مثبّت بالفعل على هذا الجهاز</span>
          ) : canInstall ? (
            <button className="btn p" onClick={triggerInstall}>
              ⬇ تثبيت التطبيق الآن (ضغطة واحدة)
            </button>
          ) : (
            <button className="btn p" onClick={triggerInstall}>
              ⬇ طريقة التثبيت على جهازك
            </button>
          )}
          {exeUrl && (
            <a className="btn" href={exeUrl}>
              💻 تحميل للويندوز (EXE)
            </a>
          )}
          {apkUrl && (
            <a className="btn g" href={apkUrl}>
              📱 تحميل للأندرويد (APK)
            </a>
          )}
        </div>

        {origin && (
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
            <span className="chip" style={{ direction: "ltr" }}>
              {origin}
            </span>
            <button className="btn g s" onClick={copyLink}>
              {copied ? "✔ تم النسخ" : "نسخ الرابط"}
            </button>
          </div>
        )}
      </div>

      <div className="dl-grid">
        <div className={"dl-card" + (platform === "windows" || platform === "mac" ? " rec" : "")}>
          <div className="row" style={{ justifyContent: "space-between", margin: 0 }}>
            <h3 style={{ margin: 0 }}>💻 الكمبيوتر (Windows / Mac)</h3>
            {(platform === "windows" || platform === "mac") && <span className="tag">جهازك</span>}
          </div>
          <p className="hint" style={{ margin: 0 }}>
            يعمل كتطبيق مستقل مع أيقونة في شريط المهام وقائمة ابدأ.
          </p>
          <ol className="dl-steps">
            <li>افتح الموقع في <b>Google Chrome</b> أو <b>Microsoft Edge</b>.</li>
            <li>اضغط زر <b>«تثبيت»</b> في أعلى الموقع أو أيقونة التثبيت في شريط العنوان.</li>
            <li>وافق على التثبيت ليظهر <b>Scarf</b> على سطح المكتب.</li>
          </ol>
          <div className="row" style={{ marginTop: "auto" }}>
            <button className="btn p s" onClick={triggerInstall} disabled={installed}>
              {installed ? "مثبّت ✔" : canInstall ? "⬇ تثبيت على الكمبيوتر" : "عرض الخطوات"}
            </button>
            {exeUrl ? (
              <a className="btn s" href={exeUrl}>
                تحميل EXE
              </a>
            ) : (
              <span className="hint">ملف EXE غير مضبوط</span>
            )}
          </div>
        </div>

        <div className={"dl-card" + (platform === "android" ? " rec" : "")}>
          <div className="row" style={{ justifyContent: "space-between", margin: 0 }}>
            <h3 style={{ margin: 0 }}>🤖 أندرويد (Android)</h3>
            {platform === "android" && <span className="tag">جهازك</span>}
          </div>
          <p className="hint" style={{ margin: 0 }}>
            تطبيق سريع بأيقونة Scarf على الشاشة الرئيسية وملء الشاشة.
          </p>
          <ol className="dl-steps">
            <li>افتح رابط الموقع المنشور (HTTPS) في متصفح <b>Chrome</b>.</li>
            <li>اضغط القائمة <b>⋮</b> أعلى الشاشة ثم <b>«تثبيت التطبيق»</b>.</li>
            <li>أو استخدم ملف <b>APK</b> المباشر إذا كان مفعّلًا.</li>
          </ol>
          <div className="row" style={{ marginTop: "auto" }}>
            <button className="btn p s" onClick={triggerInstall} disabled={installed}>
              {installed ? "مثبّت ✔" : canInstall ? "⬇ تثبيت على الهاتف" : "عرض الخطوات"}
            </button>
            {apkUrl ? (
              <a className="btn s" href={apkUrl}>
                تحميل APK
              </a>
            ) : (
              <span className="hint">ملف APK غير مضبوط</span>
            )}
          </div>
        </div>

        <div className={"dl-card" + (platform === "ios" ? " rec" : "")}>
          <div className="row" style={{ justifyContent: "space-between", margin: 0 }}>
            <h3 style={{ margin: 0 }}>🍎 آيفون وآيباد (iOS)</h3>
            {platform === "ios" && <span className="tag">جهازك</span>}
          </div>
          <p className="hint" style={{ margin: 0 }}>
            أضف Scarf إلى شاشتك الرئيسية من Safari ليفتح كتطبيق كامل.
          </p>
          <ol className="dl-steps">
            <li>افتح الرابط في متصفح <b>Safari</b>.</li>
            <li>اضغط زر المشاركة <b>⬆</b> في شريط Safari.</li>
            <li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b> ثم <b>إضافة</b>.</li>
          </ol>
          <div className="row" style={{ marginTop: "auto" }}>
            <button className="btn g s" onClick={triggerInstall}>
              عرض الشرح
            </button>
          </div>
        </div>
      </div>

      {(!apkUrl || !exeUrl) && (
        <div className="box">
          <h3 style={{ margin: "0 0 6px" }}>📦 تفعيل ملفات EXE و APK المباشرة</h3>
          <p className="hint" style={{ margin: 0 }}>
            المشروع يحتوي بالفعل على ملف بناء تلقائي <code>.github/workflows/build-apps.yml</code>. بعد نشر الموقع على رابط{" "}
            <code>https://</code> ورفعه على GitHub: أضف متغير <code>APP_URL</code> ثم شغّل <b>Build Scarf apps</b> من تبويب{" "}
            <b>Actions</b>، وضع رابطي الإصدار في <code>NEXT_PUBLIC_EXE_URL</code> و <code>NEXT_PUBLIC_APK_URL</code> داخل ملف{" "}
            <code>.env</code> لتعمل أزرار التحميل المباشرة تلقائيًا.
          </p>
        </div>
      )}
    </div>
  );
}
