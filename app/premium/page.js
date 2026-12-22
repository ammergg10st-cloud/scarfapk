import PayForm from "@/components/PayForm";

export default function Premium() {
  const number = process.env.PAY_NUMBER || "01556582484";
  const PL = [
    [10, "Lite", "15 يومًا", "مشاهدة بدون إزعاج", ["بدون إعلانات", "تاج 👑 وشارة Premium"]],
    [30, "Max", "30 يومًا", "كل شيء + التحميل والثيمات", ["كل مزايا Plus", "تحميل الحلقات", "ثيمات خاصة للحساب"]],
    [20, "Plus", "30 يومًا", "الأفضل: جودة أعلى وإطار ذهبي", ["كل مزايا Lite", "جودة 1080p و4K", "إطار ذهبي للصورة"]],
  ];
  const rows = [
    ["مشاهدة بدون إعلانات", "✔", "✔", "✔"],
    ["تاج 👑 وشارة Premium", "✔", "✔", "✔"],
    ["جودة 1080p / 4K", "—", "✔", "✔"],
    ["إطار ذهبي للصورة", "—", "✔", "✔"],
    ["تحميل الحلقات للمشاهدة لاحقًا", "—", "—", "✔"],
    ["ثيمات ألوان خاصة للحساب", "—", "—", "✔"],
  ];

  return (
    <>
      <div style={{ textAlign: "center", marginBottom: 14 }}>
        <h1 style={{ margin: "6px 0" }}>👑 Scarf Premium</h1>
        <p className="hint" style={{ margin: 0 }}>
          اختر الباقة المناسبة واستمتع بتجربة مشاهدة بدون إزعاج وبأعلى جودة.
        </p>
      </div>

      <div className="plans">
        {PL.map(([p, n, d, sub, F]) => (
          <div key={p} className={p === 30 ? "on" : ""}>
            {p === 30 && <span className="tag best">الأكثر تميزًا</span>}
            <h3 style={{ margin: "4px 0" }}>{n}</h3>
            <div style={{ fontSize: 30, fontWeight: 700, color: "var(--pink)" }}>
              {p} ج.م <small className="hint">/ {d}</small>
            </div>
            <p className="hint" style={{ margin: "4px 0 10px" }}>{sub}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
              {F.map((x) => <div key={x}>✔ {x}</div>)}
            </div>
            <div style={{ marginTop: 14 }}>
              <PayForm kind="premium" plan={p} number={number} label="اشترك" />
            </div>
          </div>
        ))}
      </div>

      <div className="box" style={{ overflowX: "auto" }}>
        <h3 style={{ margin: "0 0 10px" }}>مقارنة الباقات</h3>
        <table className="cmp">
          <thead>
            <tr>
              <th>الميزة</th>
              <th>Lite</th>
              <th>Plus</th>
              <th>Max</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b, c]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{a}</td>
                <td>{b}</td>
                <td style={{ color: "var(--org)" }}>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint" style={{ marginBottom: 0 }}>
          ملاحظة: بدون اشتراك يظهر إعلان قصير (5 ثوانٍ) مرة واحدة عند بدء كل أنمي.
        </p>
      </div>

      <div className="box" id="donate" style={{ textAlign: "center" }}>
        <h3 style={{ margin: "0 0 4px" }}>💖 ادعم Scarf</h3>
        <p className="hint" style={{ margin: "0 0 12px" }}>
          تبرعك يساعدنا نطوّر الموقع ونقدّم أفضل دوبلاج عربي.
        </p>
        <PayForm kind="donation" number={number} label="تبرع الآن" />
      </div>
    </>
  );
}
