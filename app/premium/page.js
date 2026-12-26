import PayForm from "@/components/PayForm";

export default function Premium() {
  const number = process.env.PAY_NUMBER || "01556582484";
  const PL = [
    [15, "Lite", "15 يومًا", "مشاهدة بدون إزعاج + 3 زينات أفتار", ["بدون إعلانات لمدة 15 يومًا", "تاج 👑 وشارة Premium", "🎨 3 زينات أفتار حصرية (الساكورا • نجوم الشطرنج • لطخة الدم)", "حد نبذة وحالة أكبر"], false, ""],
    [25, "Plus", "30 يومًا", "جودة أعلى + 7 زينات أفتار", ["كل مزايا Lite لمدة 30 يومًا", "جودة 1080p و4K", "🎨 7 زينات أفتار (+ البنفسج • الجمر • مصاص الدماء • الجليد)", "حدود بروفايل أعلى"], false, ""],
    [35, "Max", "30 يومًا", "كل المزايا + التحميل + 12 زينة أفتار", ["كل مزايا Plus لمدة 30 يومًا", "تحميل الحلقات للمشاهدة لاحقًا", "🎨 12 زينة أفتار (+ الأطلال • الجمشت • الزمرد • الشيطان • المجرة)", "أولوية في الدعم وحد نبذة 220 حرفًا"], true, "الأكثر طلبًا"],
    [
      250,
      "Annual VIP",
      "سنة كاملة (365 يومًا)",
      "~21 ج.م شهريًا فقط — توفير 40% + كل الـ 17 زينة!",
      [
        "كل مزايا Max لمدة 365 يومًا كاملة",
        "توفير 170 ج.م (40%) مقارنة بباقة Max الشهرية (420 ج.م)",
        "🎨 كل الـ 17 زينة أفتار (+ الفارس القرمزي • الوشاح الملكي • سيف اللهب • معبد الشمس • الرون)",
        "👑 تاج ماسي + لقب مخصّص باسمك (Custom Title)",
        "🚀 دخول مبكر للحلقات والأفلام قبل الجميع",
        "🗳 أولوية طلبات الأنمي والدبلجة والتصويت",
        "✨ أعلى حدود للنبذة والحالة (400 / 140 حرف)",
        "🎵 شارة VIP خاصة في التعليقات والموسيقى",
      ],
      true,
      "💎 الأفضل قيمة • وفّر 40%",
    ],
  ];

  const rows = [
    ["السعر", "15 ج / 15 يوم", "25 ج / شهر", "35 ج / شهر", "250 ج / سنة (21 ج/شهر)"],
    ["زينات الأفتار الحصرية (PNG)", "3 زينات", "7 زينات", "12 زينة", "كل الـ 17 زينة 💎"],
    ["مشاهدة بدون إعلانات", "15 يوم", "30 يوم", "30 يوم", "365 يوم"],
    ["تاج 👑 وشارة Premium", "✔", "✔", "✔", "💎 ماسي VIP"],
    ["جودة 1080p / 4K", "—", "✔", "✔", "✔"],
    ["تحميل الحلقات للمشاهدة لاحقًا", "—", "—", "✔", "✔"],
    ["دخول مبكر للحلقات والأفلام", "—", "—", "—", "✔"],
    ["لقب مخصّص باسمك (Custom Title)", "—", "—", "—", "✔"],
    ["أولوية طلبات الدبلجة والتصويت", "—", "—", "—", "✔"],
    ["حد النبذة في البروفايل", "160", "180", "220", "400"],
  ];

  return (
    <>
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <h1 style={{ margin: "6px 0" }}>👑 Scarf Premium</h1>
        <p className="hint" style={{ margin: 0 }}>
          اختر الباقة الشهرية أو الاشتراك السنوي VIP واستمتع بتجربة مشاهدة كاملة بدون إزعاج وبأعلى جودة.
        </p>
      </div>

      <div className="plans">
        {PL.map(([p, n, d, sub, F, highlight, badge]) => (
          <div
            key={p}
            className={highlight ? "on" : ""}
            style={
              p === 250
                ? {
                    borderColor: "var(--org)",
                    boxShadow: "0 0 32px color-mix(in srgb,var(--org) 30%,transparent)",
                  }
                : undefined
            }
          >
            {badge && (
              <span className={"tag best" + (p === 250 ? " gold" : "")}>
                {badge}
              </span>
            )}
            <h3 style={{ margin: "4px 0" }}>{n}</h3>
            <div style={{ fontSize: 30, fontWeight: 700, color: p === 250 ? "var(--org)" : "var(--pink)" }}>
              {p} ج.م <small className="hint" style={{ fontSize: 13 }}>/ {d}</small>
            </div>
            <p className="hint" style={{ margin: "4px 0 12px" }}>{sub}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13.5, textAlign: "start" }}>
              {F.map((x) => (
                <div key={x}>✔ {x}</div>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <PayForm kind="premium" plan={p} number={number} label={p === 250 ? "💎 اشترك سنويًا" : "اشترك"} />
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
              <th style={{ color: "var(--org)" }}>Annual VIP</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b, c, d]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{a}</td>
                <td>{b}</td>
                <td>{c}</td>
                <td style={{ color: "var(--org)", fontWeight: 700 }}>{d}</td>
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
