"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export default function ReactionListButton({
  type,
  id,
  label = "عرض المتفاعلين",
  compact = false,
  title = "",
  className = "btn g s",
}) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function load() {
    setOpen(true);
    setLoading(true);
    setErr("");
    try {
      const r = await fetch(`/api/reactions?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || "تعذر تحميل القائمة");
      else setData(j);
    } catch {
      setErr("تعذر الاتصال بالسيرفر");
    }
    setLoading(false);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          load();
        }}
        title={title || label}
        aria-label={title || label}
        style={compact ? { padding: "5px 8px", fontSize: 12 } : undefined}
      >
        {compact ? "👥" : `👥 ${label}`}
      </button>

      {mounted && open &&
        createPortal(
          <div className="deco-modal-bg" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
            <div className="deco-sheet" style={{ width: "min(460px, 100%)", maxHeight: "82vh" }} onClick={(e) => e.stopPropagation()}>
              <div className="deco-sheet-handle" aria-hidden="true" />
              <div className="deco-sheet-head">
                <button type="button" className="deco-icon-btn" onClick={() => setOpen(false)} aria-label="إغلاق">
                  ✕
                </button>
                <h3>
                  {data?.title || label} {typeof data?.total === "number" ? `(${data.total})` : ""}
                </h3>
                <button type="button" className="deco-icon-btn" onClick={load} title="تحديث">
                  ↻
                </button>
              </div>
              <div className="deco-scroll">
                {loading && <p className="hint" style={{ textAlign: "center" }}>جاري التحميل…</p>}
                {err && <p className="hint" style={{ textAlign: "center", color: "#ff9eb0" }}>{err}</p>}
                {!loading && !err && data?.items?.length === 0 && (
                  <p className="hint" style={{ textAlign: "center", padding: "18px 0" }}>
                    لا يوجد تفاعل بعد — كن أول واحد!
                  </p>
                )}
                {!loading && !err && data?.items?.length > 0 && (
                  <div className="react-list">
                    {data.items.map((u, idx) => (
                      <Link
                        key={`${u.userId}-${idx}`}
                        href={`/u/${u.userId}`}
                        className="react-row"
                        onClick={() => setOpen(false)}
                      >
                        <span className="av" style={{ width: 38, height: 38, fontSize: 14, marginInlineStart: 0, flexShrink: 0 }}>
                          {u.photo ? <img src={u.photo} alt="" /> : (u.name || "S")[0].toUpperCase()}
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <b style={{ display: "block", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {u.name} {u.tier > 0 || u.isAdmin ? "👑" : ""}
                          </b>
                          <div className="row" style={{ margin: 0, gap: 6, fontSize: 11 }}>
                            {u.roleLabel && (
                              <span className={"tag" + (u.isAdmin ? " gold" : " ok")} style={{ fontSize: 10 }}>
                                {u.roleLabel}
                              </span>
                            )}
                            {u.createdAt && (
                              <span className="hint">{new Date(u.createdAt).toLocaleString("ar-EG")}</span>
                            )}
                          </div>
                        </div>
                        {typeof u.value === "number" && (
                          <span className="tag gold" style={{ fontSize: 12, flexShrink: 0 }}>
                            {"★".repeat(Math.max(1, Math.min(5, u.value)))} {u.value}/5
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
