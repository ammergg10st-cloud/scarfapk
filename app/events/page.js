import Link from "next/link";
import { db } from "@/lib/db";
import { getUser, isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const u = await getUser();
  const adm = isAdmin(u);
  const events = await db.event
    .findMany({
      where: adm ? {} : { hidden: false },
      orderBy: { createdAt: "desc" },
    })
    .catch(() => []);

  return (
    <>
      <div className="sec-h">
        <div>
          <h2 style={{ margin: 0 }}>🏆 المسابقات والأحداث</h2>
          <span className="hint">كل الفعاليات والمسابقات الكبرى في Scarf — يصلك إشعار بها على الإيميل أيضًا!</span>
        </div>
        {adm && (
          <Link href="/admin?tab=events" className="btn c s">
            ➕ إضافة حدث / مسابقة
          </Link>
        )}
      </div>

      <div className="dl-grid">
        {events.map((ev) => {
          const isContest = ev.kind === "contest";
          return (
            <div
              key={ev.id}
              id={ev.id}
              className={"dl-card" + (isContest ? " rec" : "")}
              style={{
                borderColor: isContest ? "var(--org)" : "var(--cyan)",
                boxShadow: isContest ? "0 0 26px #ffc83d2e" : "0 0 26px #00e5ff24",
                padding: 0,
                overflow: "hidden",
              }}
            >
              {ev.banner && (
                <div style={{ height: 150, background: `url(${ev.banner}) center/cover no-repeat` }} />
              )}
              <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                <div className="row" style={{ margin: 0, justifyContent: "space-between" }}>
                  <span className={"tag" + (isContest ? " gold" : " ok")}>
                    {isContest ? "🏆 مسابقة كبرى" : "🎉 حدث / إيفنت"}
                  </span>
                  {ev.hidden && <span className="tag bad">مخفي</span>}
                </div>
                <h3 style={{ margin: 0, fontSize: 19 }}>{ev.title}</h3>
                {ev.description && <p className="hint" style={{ margin: 0 }}>{ev.description}</p>}
                {ev.prize && (
                  <div className="box" style={{ margin: "4px 0", padding: "8px 12px", borderColor: "var(--org)", background: "#ffc83d14" }}>
                    <b style={{ color: "var(--org)", fontSize: 13 }}>🎁 الجائزة: {ev.prize}</b>
                  </div>
                )}
                {(ev.startsAt || ev.endsAt) && (
                  <div className="hint" style={{ fontSize: 12 }}>
                    📅 {ev.startsAt ? `يبدأ: ${new Date(ev.startsAt).toLocaleDateString("ar-EG")}` : ""}
                    {ev.endsAt ? ` • ينتهي: ${new Date(ev.endsAt).toLocaleDateString("ar-EG")}` : ""}
                  </div>
                )}
                <div className="row" style={{ marginTop: "auto" }}>
                  {ev.link && (
                    <a href={ev.link} target="_blank" rel="noopener noreferrer" className={"btn s " + (isContest ? "" : "c")}>
                      ✨ شارك الآن
                    </a>
                  )}
                  {adm && (
                    <Link href="/admin?tab=events" className="btn g s">
                      ✏ إدارة
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!events.length && (
        <div className="box" style={{ textAlign: "center", padding: "28px 16px" }}>
          <div style={{ fontSize: 42 }}>🏆</div>
          <h3 style={{ margin: "6px 0" }}>ترقبوا مسابقات وأحداث Scarf قريبًا!</h3>
          <p className="hint" style={{ margin: 0 }}>
            أول ما يتم الإعلان عن مسابقة أو إيفنت جديد هيوصلك إيميل دعوة مميز وإشعار فوري داخل التطبيق.
          </p>
        </div>
      )}
    </>
  );
}
