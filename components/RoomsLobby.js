"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AvatarFrame from "./AvatarFrame";
import { useConfirm } from "./ConfirmProvider";
import { ROOM_PRIVACY } from "@/lib/rooms.mjs";

const PRIVACY_BADGE = {
  public: { label: "🌍 عامة", cls: "ok" },
  link: { label: "🔗 برابط / كود", cls: "" },
  invite: { label: "🔒 مقفولة / بدعوة", cls: "gold" },
};

export default function RoomsLobby({ me, initialRooms = [], episodes = [], users = [], preselectEp = "" }) {
  const router = useRouter();
  const { confirm } = useConfirm();
  const [rooms, setRooms] = useState(initialRooms);
  const [showCreate, setShowCreate] = useState(Boolean(preselectEp));
  const [joinCode, setJoinCode] = useState("");
  const [joinErr, setJoinErr] = useState("");
  const [joining, setJoining] = useState(false);

  // Create form state
  const preEpObj = episodes.find((e) => e.id === preselectEp);
  const [title, setTitle] = useState(preEpObj ? `سهرة: ${preEpObj.label.slice(0, 48)}` : "");
  const [privacy, setPrivacy] = useState("invite");
  const [allowGuestCtrl, setAllowGuestCtrl] = useState(false);
  const [srcMode, setSrcMode] = useState(preselectEp || episodes.length > 0 ? "ep" : "url");
  const [episodeId, setEpisodeId] = useState(preselectEp || episodes[0]?.id || "");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [inviteIds, setInviteIds] = useState([]);
  const [friendSearch, setFriendSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [rowBusy, setRowBusy] = useState("");

  const filteredUsers = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => (u.name || "").toLowerCase().includes(q));
  }, [users, friendSearch]);

  const activeRooms = useMemo(() => rooms.filter((r) => !r.closed), [rooms]);
  const closedRooms = useMemo(() => rooms.filter((r) => r.closed), [rooms]);

  function toggleInvite(uid) {
    setInviteIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  }

  async function refreshRooms() {
    try {
      const r = await fetch("/api/rooms", { cache: "no-store" });
      if (r.ok) setRooms(await r.json());
    } catch {}
  }

  async function toggleClosed(room) {
    const closing = !room.closed;
    if (closing) {
      const ok = await confirm({
        title: "إغلاق الغرفة",
        message: `عايز تقفل غرفة «${room.title}» وتنهي السهرة دلوقتي؟ (تقدر تعيد فتحها تاني في أي وقت)`,
        confirmText: "🌙 إغلاق الغرفة",
        danger: true,
      });
      if (!ok) return;
    }
    setRowBusy(room.id);
    try {
      const r = await fetch(`/api/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ closed: closing }),
      });
      if (r.ok) {
        setRooms((prev) => prev.map((x) => (x.id === room.id ? { ...x, closed: closing, isPlaying: false, voiceCount: 0 } : x)));
      }
    } finally {
      setRowBusy("");
    }
  }

  async function removeRoom(room) {
    const ok = await confirm({
      title: "حذف الغرفة نهائيًا",
      message: `متأكد إنك عايز تمسح غرفة «${room.title}» نهائيًا؟`,
      confirmText: "متابعة",
      danger: true,
      doubleConfirm: true,
    });
    if (!ok) return;
    setRowBusy(room.id);
    try {
      const r = await fetch(`/api/rooms/${room.id}`, { method: "DELETE" });
      if (r.ok) setRooms((prev) => prev.filter((x) => x.id !== room.id));
    } finally {
      setRowBusy("");
    }
  }

  async function joinByCode(e) {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    setJoinErr("");
    setJoining(true);
    try {
      const r = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setJoinErr(j.error || "تعذر دخول الغرفة");
      } else {
        router.push(`/room/${j.id}`);
      }
    } catch {
      setJoinErr("حصل خطأ في الاتصال");
    } finally {
      setJoining(false);
    }
  }

  async function createRoom(e) {
    e.preventDefault();
    setErr("");
    if (title.trim().length < 2) {
      setErr("اكتب اسم للغرفة (حرفين على الأقل)");
      return;
    }
    if (srcMode === "url" && !videoUrl.trim()) {
      setErr("حط رابط الفيديو أو اختار حلقة من القائمة");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        privacy,
        allowGuestCtrl,
        inviteIds,
      };
      if (srcMode === "ep" && episodeId) {
        payload.episodeId = episodeId;
      } else if (srcMode === "url") {
        payload.videoUrl = videoUrl.trim();
        payload.videoTitle = videoTitle.trim();
      }
      const r = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error || "تعذر إنشاء الغرفة");
        return;
      }
      router.push(`/room/${j.id}`);
    } catch {
      setErr("حصل خطأ في الاتصال");
    } finally {
      setBusy(false);
    }
  }

  function copyCode(code) {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(""), 1600);
  }

  return (
    <div className="rooms-page">
      <div className="rooms-hero box">
        <div className="rooms-hero-txt">
          <div className="row" style={{ margin: "0 0 6px", gap: 8 }}>
            <span className="tag ok">🎙 مكالمة صوتية + فويس نوت</span>
            <span className="tag gold">🍿 مشاهدة متزامنة</span>
          </div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24 }}>غرف المشاهدة مع أصحابك</h1>
          <p className="hint" style={{ margin: 0, maxWidth: 620 }}>
            اعمل غرفة خاصة أو عامة، اختار الحلقة أو رابط الفيديو، ابعت دعوة فورية للناس اللي عايزها،
            واتفرجوا مع بعض بنفس الثانية مع مكالمة صوتية، ساوند بورد، عدّاد 3-2-1، تصويتات، وفويس نوت!
          </p>
        </div>
        <div className="row" style={{ margin: 0, gap: 8 }}>
          <button
            type="button"
            className={"btn " + (showCreate ? "g" : "p")}
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? "✕ إغلاق" : "➕ إنشاء غرفة جديدة"}
          </button>
          <button type="button" className="btn g s" onClick={refreshRooms} title="تحديث الغرف">
            🔄 تحديث
          </button>
        </div>
      </div>

      {/* Join by 6-char room code */}
      <form className="box rooms-code-bar" onSubmit={joinByCode}>
        <label htmlFor="room-code-inp" style={{ margin: 0, fontWeight: 700, fontSize: 13.5, whiteSpace: "nowrap" }}>
          🔑 عندك كود غرفة؟
        </label>
        <input
          id="room-code-inp"
          className="rooms-code-inp"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="مثال: A7K9P2"
          maxLength={8}
          dir="ltr"
        />
        <button className="btn c s" disabled={joining || !joinCode.trim()}>
          {joining ? "جاري الدخول..." : "دخول بالكود"}
        </button>
        {joinErr && <span className="hint" style={{ color: "#ff8ab3" }}>{joinErr}</span>}
      </form>

      {/* Create Room Drawer */}
      {showCreate && (
        <form className="box rooms-create-box" onSubmit={createRoom}>
          <div className="row" style={{ margin: "0 0 12px", justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>🎬 إنشاء غرفة مشاهدة جديدة</h3>
            <span className="hint" style={{ fontSize: 12 }}>المضيف: {me?.name}</span>
          </div>

          <div className="rooms-form-grid">
            <div>
              <label className="hint">اسم الغرفة *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: سهرة جوجو مع الشلة 🔥"
                maxLength={80}
                required
              />
            </div>

            <div>
              <label className="hint">الخصوصية</label>
              <div className="rooms-priv-row">
                {ROOM_PRIVACY.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={"rooms-priv-btn" + (privacy === p.key ? " on" : "")}
                    onClick={() => setPrivacy(p.key)}
                    title={p.desc}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <small className="hint" style={{ display: "block", marginTop: 4 }}>
                {ROOM_PRIVACY.find((x) => x.key === privacy)?.desc}
              </small>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <div className="row" style={{ margin: "0 0 8px", gap: 8 }}>
              <button
                type="button"
                className={"btn s " + (srcMode === "ep" ? "c" : "g")}
                onClick={() => setSrcMode("ep")}
              >
                📺 اختار حلقة من الموقع
              </button>
              <button
                type="button"
                className={"btn s " + (srcMode === "url" ? "c" : "g")}
                onClick={() => setSrcMode("url")}
              >
                🔗 رابط فيديو خارجي
              </button>
            </div>

            {srcMode === "ep" ? (
              <select value={episodeId} onChange={(e) => setEpisodeId(e.target.value)}>
                {episodes.length === 0 && <option value="">لا توجد حلقات جاهزة حاليًا</option>}
                {episodes.map((ep) => (
                  <option key={ep.id} value={ep.id}>
                    {ep.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rooms-form-grid">
                <div>
                  <label className="hint">الرابط (MP4 / WebM / YouTube / Drive / OK.ru / Vimeo)</label>
                  <input
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://..."
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="hint">عنوان الفيديو (اختياري)</label>
                  <input
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    placeholder="اسم الحلقة أو الفيلم"
                    maxLength={120}
                  />
                </div>
              </div>
            )}
          </div>

          <label className="rooms-check">
            <input
              type="checkbox"
              checked={allowGuestCtrl}
              onChange={(e) => setAllowGuestCtrl(e.target.checked)}
            />
            <span>السماح للأعضاء بالتحكم في التشغيل / الإيقاف / التقديم معاك</span>
          </label>

          {/* Select Friends to Invite */}
          <div className="rooms-invite-picker">
            <div className="row" style={{ margin: "0 0 8px", justifyContent: "space-between", gap: 8 }}>
              <b style={{ fontSize: 13.5 }}>
                📨 اختار الناس اللي عايز تبعتلهم دعوة ({inviteIds.length})
              </b>
              <div className="row" style={{ margin: 0, gap: 6 }}>
                <input
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                  placeholder="🔍 ابحث بالاسم..."
                  style={{ width: 170, padding: "5px 10px", fontSize: 12.5 }}
                />
                {inviteIds.length > 0 && (
                  <button type="button" className="btn g s" onClick={() => setInviteIds([])}>
                    مسح الكل
                  </button>
                )}
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="hint" style={{ margin: 0 }}>مفيش أعضاء مطابقين للبحث.</p>
            ) : (
              <div className="rooms-user-chips">
                {filteredUsers.map((usr) => {
                  const sel = inviteIds.includes(usr.id);
                  return (
                    <button
                      key={usr.id}
                      type="button"
                      className={"rooms-user-chip" + (sel ? " on" : "")}
                      onClick={() => toggleInvite(usr.id)}
                    >
                      <AvatarFrame src={usr.photo} name={usr.name} frameKey={usr.frameStyle} size={26} />
                      <span>{usr.name}</span>
                      <small>{sel ? "✓" : "+"}</small>
                    </button>
                  );
                })}
              </div>
            )}
            <small className="hint" style={{ display: "block", marginTop: 6 }}>
              كل شخص تختاره هيوصله إشعار فوري داخل التطبيق وإشعار خارجي (Push) بدعوة الغرفة!
            </small>
          </div>

          {err && <p style={{ color: "#ff8ab3", fontSize: 13, margin: "10px 0 0" }}>{err}</p>}

          <div className="row" style={{ marginTop: 14, justifyContent: "flex-end" }}>
            <button type="button" className="btn g" onClick={() => setShowCreate(false)}>
              إلغاء
            </button>
            <button className="btn p" disabled={busy}>
              {busy ? "جاري إنشاء الغرفة..." : "🚀 افتح الغرفة وابعت الدعوات"}
            </button>
          </div>
        </form>
      )}

      {/* Active Rooms Grid */}
      <div className="sec-h" style={{ marginTop: 18 }}>
        <h2>🔥 الغرف المتاحة ({activeRooms.length})</h2>
      </div>

      {activeRooms.length === 0 ? (
        <div className="box" style={{ textAlign: "center", padding: "36px 18px" }}>
          <div style={{ fontSize: 46, marginBottom: 8 }}>🍿</div>
          <h3 style={{ margin: "0 0 6px" }}>مفيش غرف شغالة دلوقتي</h3>
          <p className="hint" style={{ margin: "0 0 14px" }}>
            ابدأ أول سهرة مشاهدة مع أصحابك واختار الحلقة اللي هتتفرجوا عليها سوا!
          </p>
          <button type="button" className="btn p" onClick={() => setShowCreate(true)}>
            ➕ أنشئ أول غرفة
          </button>
        </div>
      ) : (
        <div className="rooms-grid">
          {activeRooms.map((r) => {
            const pb = PRIVACY_BADGE[r.privacy] || PRIVACY_BADGE.invite;
            return (
              <div key={r.id} className="room-card">
                <div
                  className="room-card-poster"
                  style={r.videoPoster ? { backgroundImage: `url(${r.videoPoster})` } : undefined}
                >
                  {!r.videoPoster && <span style={{ fontSize: 38 }}>🍿</span>}
                  <div className="room-card-ov">
                    <span className={"tag " + pb.cls}>{pb.label}</span>
                    <span className={"room-live-pill" + (r.isPlaying ? " on" : "")}>
                      {r.isPlaying ? "▶ يشتغل الآن" : "⏸ متوقف"}
                    </span>
                  </div>
                  {r.voiceCount > 0 && (
                    <span className="room-voice-badge">🎙 {r.voiceCount} في المكالمة</span>
                  )}
                </div>

                <div className="room-card-body">
                  <div className="row" style={{ margin: 0, justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
                    <b className="room-card-title">{r.title}</b>
                    <button
                      type="button"
                      className="room-code-pill"
                      onClick={() => copyCode(r.code)}
                      title="اضغط لنسخ الكود"
                      dir="ltr"
                    >
                      {copiedCode === r.code ? "✓ نُسخ" : r.code}
                    </button>
                  </div>

                  {r.videoTitle && (
                    <div className="hint" style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      🎬 {r.videoTitle}
                    </div>
                  )}

                  <div className="row" style={{ margin: "6px 0 8px", gap: 8, justifyContent: "space-between" }}>
                    <div className="row" style={{ margin: 0, gap: 6 }}>
                      <AvatarFrame src={r.host?.photo} name={r.host?.name} frameKey={r.host?.frameStyle} size={24} />
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{r.host?.name}</span>
                      {r.isHost && <span className="tag ok" style={{ fontSize: 9.5, padding: "1px 6px" }}>غرفتك</span>}
                    </div>
                    <div className="row" style={{ margin: 0, gap: 8, fontSize: 11.5, color: "var(--mu)" }}>
                      <span title="متواجد الآن">🟢 {r.onlineCount}</span>
                      <span title="الأعضاء">👥 {r.memberCount}</span>
                      <span title="الرسائل">💬 {r.messageCount}</span>
                    </div>
                  </div>

                  <div className="row" style={{ margin: 0, gap: 6 }}>
                    <Link href={`/room/${r.id}`} className="btn p s" style={{ flex: 1 }}>
                      {r.isHost ? "🎬 ارجع للغرفة" : "🚪 دخول الغرفة"}
                    </Link>
                    {r.isHost && (
                      <button
                        type="button"
                        className="btn g s"
                        disabled={rowBusy === r.id}
                        onClick={() => toggleClosed(r)}
                        title="إغلاق الغرفة (إنهاء السهرة)"
                      >
                        🌙 قفل
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Host's Closed Rooms (can reopen or delete) */}
      {closedRooms.length > 0 && (
        <>
          <div className="sec-h" style={{ marginTop: 20 }}>
            <h2>🌙 غرفك المغلقة ({closedRooms.length})</h2>
          </div>
          <div className="rooms-grid">
            {closedRooms.map((r) => (
              <div key={r.id} className="room-card closed">
                <div className="room-card-body">
                  <div className="row" style={{ margin: 0, justifyContent: "space-between", gap: 6 }}>
                    <b className="room-card-title" style={{ opacity: 0.85 }}>{r.title}</b>
                    <span className="tag" style={{ fontSize: 10 }}>مغلقة</span>
                  </div>
                  {r.videoTitle && <div className="hint" style={{ fontSize: 12 }}>🎬 {r.videoTitle}</div>}
                  <div className="row" style={{ margin: "8px 0 0", gap: 6 }}>
                    <button
                      type="button"
                      className="btn c s"
                      style={{ flex: 1 }}
                      disabled={rowBusy === r.id}
                      onClick={() => toggleClosed(r)}
                    >
                      🔓 إعادة فتح
                    </button>
                    <button
                      type="button"
                      className="btn g s"
                      style={{ color: "#ff8ab3" }}
                      disabled={rowBusy === r.id}
                      onClick={() => removeRoom(r)}
                    >
                      🗑️ حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
