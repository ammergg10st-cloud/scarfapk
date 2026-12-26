"use client";
import { useState } from "react";
import { CATEGORIES, CATEGORY_LABELS, formatCategories, parseCategories } from "@/lib/categories.mjs";

export default function CategoryPicker({ value = "", onChange, label = "التصنيفات (تقدر تختار أكتر من واحد أو تضيف تصنيف جديد)" }) {
  const [custom, setCustom] = useState("");
  const [showAll, setShowAll] = useState(false);

  const selected = parseCategories(value);
  const selectedSet = new Set(selected.map((x) => x.toLowerCase()));

  const update = (nextList) => {
    onChange(formatCategories(nextList));
  };

  const toggle = (cat) => {
    const key = cat.toLowerCase();
    if (selectedSet.has(key)) {
      update(selected.filter((x) => x.toLowerCase() !== key));
    } else {
      update([...selected, cat]);
    }
  };

  const addCustom = () => {
    const parts = parseCategories(custom);
    if (!parts.length) return;
    update([...selected, ...parts]);
    setCustom("");
  };

  const visiblePresets = showAll ? CATEGORIES : CATEGORIES.slice(0, 14);

  return (
    <div style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--line)", background: "#09092480", display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="row" style={{ margin: 0, justifyContent: "space-between", gap: 6 }}>
        <b style={{ fontSize: 12.5, color: "var(--cyan)" }}>🏷 {label}</b>
        <span className="hint" style={{ fontSize: 11.5 }}>{selected.length} مختار</span>
      </div>

      {/* Selected pills */}
      {selected.length > 0 && (
        <div className="row" style={{ margin: 0, gap: 6 }}>
          {selected.map((c) => (
            <button
              key={c}
              type="button"
              className="tag ok"
              onClick={() => toggle(c)}
              style={{ cursor: "pointer", padding: "3px 10px", fontSize: 12 }}
              title="اضغط للإزالة"
            >
              {c} <span style={{ opacity: 0.85, fontWeight: 700 }}>×</span>
            </button>
          ))}
        </div>
      )}

      {/* Free custom genre input */}
      <div className="row" style={{ margin: 0, gap: 6 }}>
        <input
          style={{ flex: 1, minWidth: 160, padding: "6px 10px", fontSize: 13 }}
          placeholder="اكتب أي تصنيف جديد (مثال: سحر، قتال شوارع، أو افصل بفاصلة)..."
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
        />
        <button type="button" className="btn c s" onClick={addCustom} disabled={!custom.trim()}>
          ➕ إضافة
        </button>
      </div>

      {/* Preset genre chips */}
      <div className="row" style={{ margin: 0, gap: 5 }}>
        {visiblePresets.map((c) => {
          const on = selectedSet.has(c.toLowerCase());
          return (
            <button
              key={c}
              type="button"
              className={"btn s " + (on ? "p" : "g")}
              style={{ fontSize: 11.5, padding: "4px 10px" }}
              onClick={() => toggle(c)}
            >
              {on ? "✓ " : ""}{CATEGORY_LABELS[c] || c}
            </button>
          );
        })}
        {CATEGORIES.length > 14 && (
          <button type="button" className="btn g s" style={{ fontSize: 11.5, padding: "4px 10px" }} onClick={() => setShowAll((v) => !v)}>
            {showAll ? "إخفاء" : `+${CATEGORIES.length - 14} تصنيف`}
          </button>
        )}
      </div>
    </div>
  );
}
