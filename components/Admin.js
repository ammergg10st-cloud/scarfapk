"use client";
import { useState, useEffect } from "react";
import EpisodeManager from "./EpisodeManager";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/roles.mjs";

const CATS = ["أكشن", "مغامرات", "خيال", "كوميديا", "رومانسي", "دراما", "غموض", "رياضي", "مدرسي"];
const J = (u, m = "GET", b) =>
  fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || "حدث خطأ" };
  });

async function upload(file, onP) {
  const r = await J("/api/upload", "POST", { name: file.name, type: file.type });
  if (r.error || !r.uploadUrl) throw new Error(r.error || "upload");
  await new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open("PUT", r.uploadUrl);
    x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    x.upload.onprogress = (e) => e.total && onP(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? res() : rej(new Error("upload")));
    x.onerror = rej;
    x.send(file);
  });
  return r.publicUrl;
}

export default function Admin({ me }) {
  const perms = me?.perms || [];
  const isSuper = !!me?.isAdmin || perms.includes("*");
  const has = (p) => isSuper || perms.includes(p);

  const tabs = [
    has("anime:create") && ["anime", "الأنمي"],
    has("episodes:upload") && ["ep", "رفع حلقة"],
    has("manga:manage") && ["manga", "المانجا"],
    has("music:manage") && ["music", "الموسيقى"],
    has("ads:manage") && ["ads", "الإعلانات"],
    has("users:view") && ["users", "المستخدمون"],
    has("payments:manage") && ["pay", "الدفع"],
  ].filter(Boolean);

  const [tab, setTab] = useState(tabs[0]?.[0] || "anime");
  const [anime, setAnime] = useState([]);
  const [manga, setManga] = useState([]);
  const [users, setUsers] = useState([]);
  const [pays, setPays] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [ads, setAds] = useState([]);
  const [prog, setProg] = useState(0);
  const [msg, setMsg] = useState("");

  const [a, setA] = useState({ title: "", orig: "", description: "", year: "", category: "أكشن", type: "series", status: "مستمر" });
  const [cover, setCover] = useState(null);
  const [mg, setMg] = useState({ title: "", orig: "", description: "", category: "أكشن", status: "مستمر" });
  const [mgCover, setMgCover] = useState(null);
  const [ch, setCh] = useState({ mangaId: "", num: "", title: "", pages: "" });
  const [tr, setTr] = useState({ title: "", artist: "", file: null });
  const [ad, setAd] = useState({ title: "", url: "", slot: "home", file: null });

  const load = async () => {
    const tasks = [];
    if (has("anime:create") || has("episodes:upload")) tasks.push(J("/api/anime").then((r) => Array.isArray(r) && setAnime(r)));
    if (has("manga:manage")) tasks.push(J("/api/manga").then((r) => Array.isArray(r) && setManga(r)));
    if (has("music:manage")) tasks.push(J("/api/music").then((r) => Array.isArray(r) && setTracks(r)));
    if (has("ads:manage")) tasks.push(J("/api/ads").then((r) => Array.isArray(r) && setAds(r)));
    if (has("users:view")) tasks.push(J("/api/admin/users").then((r) => Array.isArray(r) && setUsers(r)));
    if (has("payments:manage")) tasks.push(J("/api/payments").then((r) => Array.isArray(r) && setPays(r)));
    await Promise.all(tasks);
  };

  useEffect(() => {
    load();
  }, []);

  const ok = (t) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 3500);
  };

  async function addAnime() {
    try {
      const c = cover ? await upload(cover, setProg) : "";
      const r = await J("/api/anime", "POST", { ...a, cover: c });
      if (r.error) return ok(r.error);
      setA({ ...a, title: "", orig: "", description: "" });
      setCover(null);
      ok("تمت إضافة الأنمي");
      load();
    } catch (e) {
      ok(e.message || "فشل الرفع");
    }
  }

  async function addManga() {
    try {
      const c = mgCover ? await upload(mgCover, setProg) : "";
      const r = await J("/api/manga", "POST", { ...mg, cover: c });
      if (r.error) return ok(r.error);
      setMg({ ...mg, title: "", orig: "", description: "" });
      setMgCover(null);
      ok("تمت إضافة المانجا");
      load();
    } catch (e) {
      ok(e.message || "فشل الرفع");
    }
  }

  async function addChapter() {
    const r = await J("/api/manga/chapters", "POST", ch);
    if (r.error) return ok(r.error);
    setCh({ ...ch, num: "", title: "", pages: "" });
    ok("تم نشر الفصل");
    load();
  }

  async function addTrack() {
    if (!tr.title || !tr.file) return ok("اكتب العنوان واختر ملفًا");
    try {
      const url = await upload(tr.file, setProg);
      const r = await J("/api/music", "POST", { title: tr.title, artist: tr.artist, url });
      if (r.error) return ok(r.error);
      setTr({ title: "", artist: "", file: null });
      ok("تمت الإضافة");
      load();
    } catch (e) {
      ok(e.message || "فشل الرفع");
    }
  }

  async function addAd() {
    try {
      const img = ad.file ? await upload(ad.file, setProg) : "";
      const r = await J("/api/ads", "POST", { title: ad.title, url: ad.url, slot: ad.slot, img });
      if (r.error) return ok(r.error);
      setAd({ title: "", url: "", slot: "home", file: null });
      ok("تمت إضافة الإعلان");
      load();
    } catch (e) {
      ok(e.message || "فشل الرفع");
    }
  }

  const del = async (u, t) => {
    if (confirm(t)) {
      const r = await J(u, "DELETE");
      if (r.error) return ok(r.error);
      load();
    }
  };

  return (
    <>
      <div className="box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div>
          <b style={{ fontSize: 18 }}>⚙ {isSuper ? "لوحة الإدارة الكاملة" : "لوحة الطاقم"}</b>
          <div className="hint">
            مرحبًا {me?.name} • رتبتك: <span className="tag gold">{me?.label}</span>
          </div>
        </div>
        <span className="hint">
          {isSuper
            ? "لديك كل الصلاحيات (الأدمن الرئيسي محصور بإيميلك المحدد فقط)."
            : "تظهر هنا فقط الأدوات المسموحة لرتبتك."}
        </span>
      </div>

      <div className="row">
        {tabs.map(([k, l]) => (
          <button key={k} className={"btn s " + (tab === k ? "p" : "g")} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>

      {msg && <div className="box">{msg}</div>}
      {prog > 0 && prog < 100 && <div className="hint">جاري الرفع {prog}%</div>}

      {tab === "anime" && has("anime:create") && (
        <div className="box">
          <h3>إضافة أنمي</h3>
          <div className="row">
            <input placeholder="الاسم العربي" value={a.title} onChange={(x) => setA({ ...a, title: x.target.value })} />
            <input placeholder="الاسم الأصلي" value={a.orig} onChange={(x) => setA({ ...a, orig: x.target.value })} />
            <input placeholder="السنة" size="5" value={a.year} onChange={(x) => setA({ ...a, year: x.target.value })} />
            <select value={a.category} onChange={(x) => setA({ ...a, category: x.target.value })}>
              {CATS.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={a.type} onChange={(x) => setA({ ...a, type: x.target.value })}>
              <option value="series">مسلسل</option>
              <option value="movie">فيلم</option>
            </select>
          </div>
          <div className="row">
            <input style={{ flex: 1 }} placeholder="القصة والوصف" value={a.description} onChange={(x) => setA({ ...a, description: x.target.value })} />
            <input type="file" accept="image/*" onChange={(x) => setCover(x.target.files[0])} />
            <button className="btn p" onClick={addAnime}>إضافة</button>
          </div>
          {anime.map((x) => (
            <div className="row" key={x.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
              <b>{x.title}</b>
              <span className="hint">{x.category} • {x.episodes?.length || 0} حلقة {x.hidden ? "• مخفي" : ""}</span>
              {has("anime:edit") && (
                <button className="btn s g" onClick={async () => { const r = await J("/api/anime/" + x.id, "PATCH", { hidden: !x.hidden }); if (r.error) return ok(r.error); load(); }}>
                  {x.hidden ? "إظهار" : "إخفاء"}
                </button>
              )}
              {has("anime:delete") && (
                <button className="btn s g" onClick={() => del("/api/anime/" + x.id, "حذف الأنمي وكل حلقاته؟")}>حذف</button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "ep" && has("episodes:upload") && <EpisodeManager anime={anime} reload={load} />}

      {tab === "manga" && has("manga:manage") && (
        <div className="box">
          <h3>📚 إدارة المانجا</h3>
          <div className="row">
            <input placeholder="اسم المانجا" value={mg.title} onChange={(x) => setMg({ ...mg, title: x.target.value })} />
            <input placeholder="الاسم الأصلي" value={mg.orig} onChange={(x) => setMg({ ...mg, orig: x.target.value })} />
            <select value={mg.category} onChange={(x) => setMg({ ...mg, category: x.target.value })}>
              {CATS.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={mg.status} onChange={(x) => setMg({ ...mg, status: x.target.value })}>
              <option>مستمر</option>
              <option>مكتمل</option>
            </select>
          </div>
          <div className="row">
            <input style={{ flex: 1 }} placeholder="القصة والوصف" value={mg.description} onChange={(x) => setMg({ ...mg, description: x.target.value })} />
            <input type="file" accept="image/*" onChange={(x) => setMgCover(x.target.files[0])} />
            <button className="btn p" onClick={addManga}>إضافة مانجا</button>
          </div>

          <hr style={{ borderColor: "var(--line)", margin: "16px 0" }} />
          <h4>إضافة فصل مانجا</h4>
          <div className="row">
            <select value={ch.mangaId} onChange={(x) => setCh({ ...ch, mangaId: x.target.value })}>
              <option value="">اختر المانجا…</option>
              {manga.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
            <input placeholder="رقم الفصل" type="number" style={{ width: 110 }} value={ch.num} onChange={(x) => setCh({ ...ch, num: x.target.value })} />
            <input placeholder="عنوان الفصل (اختياري)" value={ch.title} onChange={(x) => setCh({ ...ch, title: x.target.value })} />
          </div>
          <textarea
            style={{ width: "100%", margin: "6px 0" }}
            rows={4}
            placeholder="روابط صور الصفحات (رابط في كل سطر: https://...)"
            value={ch.pages}
            onChange={(x) => setCh({ ...ch, pages: x.target.value })}
          />
          <button className="btn p s" onClick={addChapter}>نشر الفصل</button>

          <hr style={{ borderColor: "var(--line)", margin: "16px 0" }} />
          {manga.map((m) => (
            <div key={m.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
              <div className="row">
                <b>{m.title}</b>
                <span className="hint">{m.category} • {m.chapters?.length || 0} فصل {m.hidden ? "• مخفي" : ""}</span>
                <button className="btn s g" onClick={async () => { await J("/api/manga/" + m.id, "PATCH", { hidden: !m.hidden }); load(); }}>
                  {m.hidden ? "إظهار" : "إخفاء"}
                </button>
                {has("manga:delete") && (
                  <button className="btn s g" onClick={() => del("/api/manga/" + m.id, "حذف المانجا وكل فصولها؟")}>حذف</button>
                )}
              </div>
              {m.chapters?.length > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  {m.chapters.map((c) => (
                    <span key={c.id} className="chip">
                      فصل {c.num}
                      {has("manga:delete") && (
                        <button style={{ background: "none", border: 0, cursor: "pointer", color: "#ff8a8a" }} onClick={() => del("/api/manga/chapters?id=" + c.id, "حذف الفصل؟")}>×</button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "music" && has("music:manage") && (
        <div className="box">
          <h3>🎵 الموسيقى</h3>
          <div className="row">
            <input placeholder="العنوان" value={tr.title} onChange={(x) => setTr({ ...tr, title: x.target.value })} />
            <input placeholder="الفنان / الأنمي" value={tr.artist} onChange={(x) => setTr({ ...tr, artist: x.target.value })} />
            <input type="file" accept="audio/*" onChange={(x) => setTr({ ...tr, file: x.target.files[0] })} />
            <button className="btn p" onClick={addTrack}>رفع</button>
          </div>
          {tracks.map((t) => (
            <div className="row" key={t.id}>
              {t.title} <span className="hint">{t.artist}</span>
              <button className="btn s g" onClick={() => del("/api/music?id=" + t.id, "حذف المقطع؟")}>حذف</button>
            </div>
          ))}
        </div>
      )}

      {tab === "ads" && has("ads:manage") && (
        <div className="box">
          <h3>💰 الإعلانات</h3>
          <div className="row">
            <input placeholder="نص الإعلان" value={ad.title} onChange={(x) => setAd({ ...ad, title: x.target.value })} />
            <input style={{ flex: 1 }} placeholder="رابط المعلن https://…" value={ad.url} onChange={(x) => setAd({ ...ad, url: x.target.value })} />
            <select value={ad.slot} onChange={(x) => setAd({ ...ad, slot: x.target.value })}>
              <option value="home">الرئيسية والأنمي</option>
              <option value="player">قبل المشاهدة (5 ثوانٍ)</option>
            </select>
            <input type="file" accept="image/*" onChange={(x) => setAd({ ...ad, file: x.target.files[0] })} />
            <button className="btn p" onClick={addAd}>إضافة</button>
          </div>
          {ads.map((x) => (
            <div className="row" key={x.id}>
              <b>{x.title}</b>
              <span className="tag">{x.slot}</span>
              <span className="hint">مشاهدات {x.views} • نقرات {x.clicks} {x.active ? "" : "• موقوف"}</span>
              <button className="btn s g" onClick={async () => { await J("/api/ads", "PATCH", { id: x.id, active: !x.active }); load(); }}>
                {x.active ? "إيقاف" : "تفعيل"}
              </button>
              <button className="btn s g" onClick={() => del("/api/ads?id=" + x.id, "حذف الإعلان؟")}>حذف</button>
            </div>
          ))}
          <p className="hint">أعضاء Premium لا يرون الإعلانات.</p>
        </div>
      )}

      {tab === "users" && has("users:view") && (
        <div className="box">
          <h3>المستخدمون والرتب ({users.length})</h3>
          {!isSuper && (
            <p className="hint">بصفتك أدمن مساعد يمكنك حظر/فك حظر الأعضاء العاديين فقط. تغيير الرتب وPremium والحذف للأدمن الرئيسي فقط.</p>
          )}
          {users.map((u) => {
            const lockedAdmin = u.role === "ADMIN" || u.isLockedAdmin;
            const canBanThis = !lockedAdmin && u.id !== me.id && (isSuper || u.role === "USER");
            return (
              <div className="row" key={u.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
                <b>{u.name}{u.tier ? " 👑" : ""}</b>
                <span className={"tag" + (lockedAdmin ? " gold" : u.role !== "USER" ? " ok" : "")}>
                  {ROLE_LABELS[u.role] || u.role}
                </span>
                <span className="hint">
                  {u.email}
                  {u.premiumUntil ? " • ينتهي " + new Date(u.premiumUntil).toLocaleDateString("ar-EG") : ""}
                  {u.banned ? " • محظور" : ""}
                </span>

                {isSuper && !lockedAdmin && (
                  <select
                    value={ASSIGNABLE_ROLES.includes(u.role) ? u.role : "USER"}
                    onChange={async (ev) => {
                      const r = await J("/api/admin/users", "PATCH", { id: u.id, role: ev.target.value });
                      if (r.error) return ok(r.error);
                      ok(`تم تغيير رتبة ${u.name} إلى ${ROLE_LABELS[ev.target.value]}`);
                      load();
                    }}
                  >
                    {ASSIGNABLE_ROLES.map((rk) => (
                      <option key={rk} value={rk}>{ROLE_LABELS[rk]}</option>
                    ))}
                  </select>
                )}

                {canBanThis &&
                  (u.banned ? (
                    <button className="btn s" onClick={async () => { await J("/api/admin/users", "PATCH", { id: u.id, banned: false }); load(); }}>رفع الحظر</button>
                  ) : (
                    <button className="btn s g" onClick={async () => { const r = prompt("سبب الحظر؟"); if (r !== null) { await J("/api/admin/users", "PATCH", { id: u.id, banned: true, banReason: r }); load(); } }}>حظر</button>
                  ))}

                {isSuper && [7, 15, 30].map((d) => (
                  <button key={d} className="btn s g" onClick={async () => { await J("/api/admin/users", "PATCH", { id: u.id, days: d, tier: u.tier || 1 }); load(); }}>+{d} يوم</button>
                ))}
                {isSuper && u.tier > 0 && (
                  <button className="btn s g" onClick={async () => { await J("/api/admin/users", "PATCH", { id: u.id, clearPremium: true }); load(); }}>إلغاء Premium</button>
                )}
                {isSuper && !lockedAdmin && u.id !== me.id && (
                  <button className="btn s g" onClick={() => del("/api/admin/users?id=" + u.id, "حذف الحساب؟")}>حذف</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "pay" && has("payments:manage") && (
        <div className="box">
          <h3>طلبات الدفع والتبرعات</h3>
          {pays.map((p) => (
            <div className="row" key={p.id}>
              <b>{p.user.name}</b>
              <span className="tag">{p.kind === "premium" ? "Premium " + p.plan : "تبرع"} {p.amount} ج</span>
              <span className="hint">{p.phone} • {p.ref} • {p.status}</span>
              {p.status === "pending" && (
                <>
                  <button className="btn s" onClick={async () => { await J("/api/payments", "PATCH", { id: p.id, action: "approve" }); load(); }}>تأكيد</button>
                  <button className="btn s g" onClick={async () => { await J("/api/payments", "PATCH", { id: p.id, action: "reject" }); load(); }}>رفض</button>
                </>
              )}
            </div>
          ))}
          {!pays.length && <p className="hint">لا توجد طلبات دفع بعد.</p>}
        </div>
      )}
    </>
  );
}
