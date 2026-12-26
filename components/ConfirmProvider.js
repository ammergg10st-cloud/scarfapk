"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const ConfirmCtx = createContext(null);

export function ConfirmProvider({ children }) {
  const [mounted, setMounted] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [step, setStep] = useState(1);
  const [inputVal, setInputVal] = useState("");
  const resolverRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (dialog?.kind === "prompt") {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [dialog]);

  const close = useCallback((val) => {
    const fn = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    setStep(1);
    setInputVal("");
    if (fn) fn(val);
  }, []);

  const confirm = useCallback((input, opts = {}) => {
    const cfg = typeof input === "string" ? { message: input, ...opts } : { ...input };
    const isDanger = cfg.danger !== undefined ? Boolean(cfg.danger) : true;
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(false);
      resolverRef.current = resolve;
      setStep(1);
      setDialog({
        kind: "confirm",
        title: cfg.title || (isDanger ? "تأكيد الحذف" : "تأكيد الإجراء"),
        message: cfg.message || "",
        detail: cfg.detail || "",
        icon: cfg.icon || (isDanger ? "🗑️" : "✨"),
        confirmText: cfg.confirmText || (isDanger ? "نعم، حذف" : "تأكيد"),
        cancelText: cfg.cancelText || "إلغاء",
        danger: isDanger,
        doubleConfirm: Boolean(cfg.doubleConfirm),
        secondTitle: cfg.secondTitle || "تأكيد أخير — لا يمكن التراجع!",
        secondMessage: cfg.secondMessage || "سيتم الحذف بشكل نهائي الآن. هل أنت متأكد تمامًا؟",
        secondConfirmText: cfg.secondConfirmText || "حذف نهائيًا",
      });
    });
  }, []);

  const prompt = useCallback((input, opts = {}) => {
    const cfg = typeof input === "string" ? { message: input, ...opts } : { ...input };
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(null);
      resolverRef.current = resolve;
      setStep(1);
      setInputVal(cfg.defaultValue || "");
      setDialog({
        kind: "prompt",
        title: cfg.title || "إدخال بيانات",
        message: cfg.message || "",
        detail: cfg.detail || "",
        placeholder: cfg.placeholder || "اكتب هنا…",
        icon: cfg.icon || "🚫",
        confirmText: cfg.confirmText || "تأكيد",
        cancelText: cfg.cancelText || "إلغاء",
        danger: Boolean(cfg.danger),
      });
    });
  }, []);

  const alert = useCallback((input, opts = {}) => {
    const cfg = typeof input === "string" ? { message: input, ...opts } : { ...input };
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(true);
      resolverRef.current = resolve;
      setStep(1);
      setDialog({
        kind: "alert",
        title: cfg.title || "تنبيه",
        message: cfg.message || "",
        detail: cfg.detail || "",
        icon: cfg.icon || (cfg.danger ? "⚠️" : "✨"),
        confirmText: cfg.confirmText || "حسنًا",
        danger: Boolean(cfg.danger),
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        close(dialog.kind === "prompt" ? null : dialog.kind === "alert" ? true : false);
      }
      if (e.key === "Enter" && dialog.kind === "prompt") {
        e.preventDefault();
        close(inputVal);
      } else if (e.key === "Enter" && dialog.kind === "alert") {
        e.preventDefault();
        close(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, close, inputVal]);

  const onConfirmClick = () => {
    if (!dialog) return;
    if (dialog.kind === "prompt") {
      close(inputVal);
      return;
    }
    if (dialog.kind === "confirm" && dialog.doubleConfirm && step === 1) {
      setStep(2);
      return;
    }
    close(true);
  };

  const isSecond = dialog?.kind === "confirm" && dialog.doubleConfirm && step === 2;

  return (
    <ConfirmCtx.Provider value={{ confirm, prompt, alert }}>
      {children}
      {mounted && dialog
        ? createPortal(
            <div
              className="cfm-bg"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cfm-title"
              onClick={() => close(dialog.kind === "prompt" ? null : dialog.kind === "alert" ? true : false)}
            >
              <div
                className={"cfm-card" + (dialog.danger ? " danger" : "") + (isSecond ? " shake" : "")}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="cfm-glow" aria-hidden="true" />
                <div className={"cfm-icon" + (dialog.danger ? " danger" : "")} aria-hidden="true">
                  {isSecond ? "⚠️" : dialog.icon}
                </div>
                <h3 id="cfm-title" className="cfm-title">
                  {isSecond ? dialog.secondTitle : dialog.title}
                </h3>
                {dialog.message && (
                  <p className="cfm-msg">
                    {isSecond ? dialog.secondMessage : dialog.message}
                  </p>
                )}
                {dialog.detail && (
                  <div className="cfm-detail" dir="auto">
                    {dialog.detail}
                  </div>
                )}
                {dialog.kind === "prompt" && (
                  <input
                    ref={inputRef}
                    className="cfm-input"
                    value={inputVal}
                    placeholder={dialog.placeholder}
                    onChange={(e) => setInputVal(e.target.value)}
                  />
                )}
                {dialog.kind === "confirm" && dialog.doubleConfirm && (
                  <div className="cfm-steps" aria-hidden="true">
                    <span className={step >= 1 ? "on" : ""} />
                    <span className={step >= 2 ? "on" : ""} />
                  </div>
                )}
                <div className="cfm-actions">
                  <button
                    type="button"
                    className={"cfm-btn cfm-ok" + (dialog.danger ? " danger" : "")}
                    onClick={onConfirmClick}
                  >
                    {isSecond ? dialog.secondConfirmText : dialog.doubleConfirm ? "متابعة" : dialog.confirmText}
                  </button>
                  {dialog.kind !== "alert" && (
                    <button
                      type="button"
                      className="cfm-btn cfm-cancel"
                      onClick={() => close(dialog.kind === "prompt" ? null : false)}
                    >
                      {dialog.cancelText}
                    </button>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </ConfirmCtx.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmCtx);
  if (!ctx) {
    return {
      confirm: async () => false,
      prompt: async () => null,
      alert: async () => {},
    };
  }
  return ctx;
}

export default ConfirmProvider;
