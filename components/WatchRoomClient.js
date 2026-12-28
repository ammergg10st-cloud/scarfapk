"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AvatarFrame from "./AvatarFrame";
import { useConfirm } from "./ConfirmProvider";
import { ROOM_EMOJIS, ROOM_PRIVACY, roomEmbedUrl } from "@/lib/rooms.mjs";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const PRIVACY_LABEL = {
  public: "🌍 عامة",
  link: "🔗 برابط / كود",
  invite: "🔒 بدعوة فقط",
};

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function WatchRoomClient({ initialData, episodes = [], allUsers = [] }) {
  const router = useRouter();
  const { confirm } = useConfirm();

  const [room, setRoom] = useState(initialData.room);
  const [me] = useState(initialData.me);
  const [members, setMembers] = useState(initialData.members || []);
  const [messages, setMessages] = useState(initialData.messages || []);
  const [polls, setPolls] = useState(initialData.polls || []);
  const [floatingEmojis, setFloatingEmojis] = useState([]);
  const [roomError, setRoomError] = useState("");

  // Side panel tab
  const [tab, setTab] = useState("chat");
  const [chatText, setChatText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  // Poll creation
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQ, setPollQ] = useState("");
  const [pollOpts, setPollOpts] = useState(["", ""]);

  // Invite friends inside room
  const [inviteSearch, setInviteSearch] = useState("");
  const [inviteSel, setInviteSel] = useState([]);
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);

  // Host settings
  const [editTitle, setEditTitle] = useState(initialData.room.title);
  const [editPrivacy, setEditPrivacy] = useState(initialData.room.privacy);
  const [editGuestCtrl, setEditGuestCtrl] = useState(initialData.room.allowGuestCtrl);
  const [switchEpId, setSwitchEpId] = useState(initialData.room.episodeId || episodes[0]?.id || "");
  const [switchUrl, setSwitchUrl] = useState("");
  const [switchUrlTitle, setSwitchUrlTitle] = useState("");
  const [hostMsg, setHostMsg] = useState("");

  // Copy feedback
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Sync player refs
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const applyingRemoteRef = useRef(false);
  const lastPushRef = useRef(0);
  const seenReactionsRef = useRef(new Set());
  const chatEndRef = useRef(null);
  const lastMsgCountRef = useRef(initialData.messages?.length || 0);

  // WebRTC Voice Call state & refs
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceErr, setVoiceErr] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [remotePeerIds, setRemotePeerIds] = useState([]);
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> RTCPeerConnection
  const remoteStreamsRef = useRef(new Map()); // peerId -> MediaStream
  const pendingIceRef = useRef(new Map()); // peerId -> RTCIceCandidateInit[]
  const audioElsRef = useRef(new Map()); // peerId -> <audio>
  const signalCursorRef = useRef(0);
  const inVoiceRef = useRef(false);
  const mutedRef = useRef(false);
  const membersRef = useRef(members);

  useEffect(() => { inVoiceRef.current = inVoice; }, [inVoice]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { membersRef.current = members; }, [members]);

  const canControl = me.isHost || me.isAdmin || room.allowGuestCtrl;
  const embedSrc = useMemo(() => roomEmbedUrl(room.videoUrl || ""), [room.videoUrl]);
  const isHls = !embedSrc && /\.m3u8(\?|$)/i.test(room.videoUrl || "");
  const onlineCount = useMemo(() => members.filter((m) => m.online).length, [members]);
  const voiceMembers = useMemo(() => members.filter((m) => m.inVoice), [members]);

  const invitableUsers = useMemo(() => {
    const memberSet = new Set(members.map((m) => m.userId));
    const q = inviteSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (memberSet.has(u.id)) return false;
      if (!q) return true;
      return (u.name || "").toLowerCase().includes(q);
    });
  }, [allUsers, members, inviteSearch]);

  // Spawn floating emojis over the video
  const spawnEmojis = useCallback((list) => {
    if (!Array.isArray(list) || !list.length) return;
    const fresh = [];
    for (const r of list) {
      if (!r?.id || seenReactionsRef.current.has(r.id)) continue;
      seenReactionsRef.current.add(r.id);
      if (seenReactionsRef.current.size > 200) {
        const first = seenReactionsRef.current.values().next().value;
        seenReactionsRef.current.delete(first);
      }
      fresh.push({
        id: r.id,
        emoji: r.emoji,
        userName: r.userName || "",
        left: 10 + Math.random() * 80,
        dur: 2.6 + Math.random() * 1.1,
      });
    }
    if (!fresh.length) return;
    setFloatingEmojis((prev) => [...prev.slice(-24), ...fresh]);
    setTimeout(() => {
      const ids = new Set(fresh.map((x) => x.id));
      setFloatingEmojis((prev) => prev.filter((x) => !ids.has(x.id)));
    }, 4200);
  }, []);

  // Load video source / HLS
  useEffect(() => {
    const v = videoRef.current;
    if (!v || embedSrc || !room.videoUrl) return;
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (isHls) {
      let cancelled = false;
      if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = room.videoUrl;
      } else {
        import("hls.js").then(({ default: Hls }) => {
          if (cancelled || !videoRef.current) return;
          if (Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true });
            hls.loadSource(room.videoUrl);
            hls.attachMedia(videoRef.current);
            hlsRef.current = hls;
          } else {
            videoRef.current.src = room.videoUrl;
          }
        }).catch(() => {
          if (videoRef.current) videoRef.current.src = room.videoUrl;
        });
      }
      return () => {
        cancelled = true;
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    } else {
      v.src = room.videoUrl;
    }
  }, [room.videoUrl, embedSrc, isHls]);

  // Apply remote playback sync to <video>
  const syncVideoToRoom = useCallback((r) => {
    const v = videoRef.current;
    if (!v || embedSrc) return;
    // Skip aggressive overwrite if user JUST pushed an update < 1.2s ago
    if (Date.now() - lastPushRef.current < 1200) return;

    const targetTime = Number(r.currentTime || 0);
    const drift = Math.abs((v.currentTime || 0) - targetTime);
    if (Number.isFinite(targetTime) && targetTime >= 0 && drift > 2.2) {
      applyingRemoteRef.current = true;
      try { v.currentTime = targetTime; } catch {}
      setTimeout(() => { applyingRemoteRef.current = false; }, 350);
    }

    if (r.isPlaying && v.paused) {
      applyingRemoteRef.current = true;
      v.play().catch(() => {}).finally(() => {
        setTimeout(() => { applyingRemoteRef.current = false; }, 350);
      });
    } else if (!r.isPlaying && !v.paused) {
      applyingRemoteRef.current = true;
      v.pause();
      setTimeout(() => { applyingRemoteRef.current = false; }, 350);
    }
  }, [embedSrc]);

  // Push playback update from host/controller
  const pushPlayback = useCallback(async (isPlaying, currentTime) => {
    if (!canControl || applyingRemoteRef.current) return;
    lastPushRef.current = Date.now();
    try {
      await fetch(`/api/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPlaying, currentTime: Number(currentTime || 0) }),
      });
    } catch {}
  }, [canControl, room.id]);

  // Poll room state every 2 seconds
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const qs = `?inVoice=${inVoiceRef.current ? "1" : "0"}&muted=${mutedRef.current ? "1" : "0"}`;
        const r = await fetch(`/api/rooms/${room.id}${qs}`, { cache: "no-store" });
        if (!active) return;
        if (r.status === 404 || r.status === 410 || r.status === 403) {
          const j = await r.json().catch(() => ({}));
          setRoomError(j.error || "تم إغلاق الغرفة أو لم يعد لديك صلاحية الدخول");
          return;
        }
        if (!r.ok) return;
        const j = await r.json();
        setRoom((prev) => {
          // If host changed settings remotely, keep host form synced gently when unchanged
          if (prev.videoUrl !== j.room.videoUrl) {
            return j.room;
          }
          return j.room;
        });
        setMembers(j.members || []);
        setMessages(j.messages || []);
        setPolls(j.polls || []);
        spawnEmojis(j.reactions || []);
        syncVideoToRoom(j.room);
      } catch {}
    };
    const timer = setInterval(poll, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [room.id, spawnEmojis, syncVideoToRoom]);

  // Auto-scroll chat when new messages arrive
  useEffect(() => {
    if (messages.length > lastMsgCountRef.current && tab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    lastMsgCountRef.current = messages.length;
  }, [messages.length, tab]);

  // ================= WebRTC Mesh Voice Call =================
  const sendSignal = useCallback(async (toId, kind, payloadObj) => {
    try {
      await fetch(`/api/rooms/${room.id}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toId, kind, payload: JSON.stringify(payloadObj) }),
      });
    } catch {}
  }, [room.id]);

  const closePeer = useCallback((peerId) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      try { pc.close(); } catch {}
      peersRef.current.delete(peerId);
    }
    remoteStreamsRef.current.delete(peerId);
    pendingIceRef.current.delete(peerId);
    setRemotePeerIds((prev) => prev.filter((id) => id !== peerId));
  }, []);

  const ensurePeer = useCallback((peerId) => {
    if (peersRef.current.has(peerId)) return peersRef.current.get(peerId);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    const local = localStreamRef.current;
    if (local) {
      local.getTracks().forEach((tr) => pc.addTrack(tr, local));
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) sendSignal(peerId, "ice", ev.candidate.toJSON());
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      remoteStreamsRef.current.set(peerId, stream);
      const el = audioElsRef.current.get(peerId);
      if (el && el.srcObject !== stream) {
        el.srcObject = stream;
        el.play().catch(() => {});
      }
      setRemotePeerIds((prev) => (prev.includes(peerId) ? prev : [...prev, peerId]));
    };

    pc.onconnectionstatechange = () => {
      if (["failed", "closed"].includes(pc.connectionState)) {
        closePeer(peerId);
      }
    };

    peersRef.current.set(peerId, pc);
    return pc;
  }, [sendSignal, closePeer]);

  const leaveVoice = useCallback(() => {
    inVoiceRef.current = false;
    setInVoice(false);
    setVoiceStatus("");
    peersRef.current.forEach((pc) => {
      try { pc.close(); } catch {}
    });
    peersRef.current.clear();
    remoteStreamsRef.current.clear();
    pendingIceRef.current.clear();
    setRemotePeerIds([]);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    fetch(`/api/rooms/${room.id}?inVoice=0&muted=0`, { cache: "no-store" }).catch(() => {});
  }, [room.id]);

  const joinVoice = useCallback(async () => {
    setVoiceErr("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceErr("المتصفح لا يدعم المكالمة الصوتية هنا — افتح الموقع من Chrome/Safari عبر HTTPS.");
      return;
    }
    setVoiceStatus("جاري فتح المايك...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      localStreamRef.current = stream;
      signalCursorRef.current = Date.now() - 5000;
      inVoiceRef.current = true;
      mutedRef.current = false;
      setMuted(false);
      setInVoice(true);
      setVoiceStatus("متصل بالمكالمة");
      await fetch(`/api/rooms/${room.id}?inVoice=1&muted=0`, { cache: "no-store" }).catch(() => {});
    } catch {
      setVoiceStatus("");
      setVoiceErr("تعذر الوصول للمايكروفون — اسمح بصلاحية المايك من المتصفح وجرب تاني.");
    }
  }, [room.id]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    fetch(`/api/rooms/${room.id}?inVoice=1&muted=${next ? "1" : "0"}`, { cache: "no-store" }).catch(() => {});
  }, [room.id]);

  // Attach remote streams to audio tags whenever list updates
  useEffect(() => {
    remotePeerIds.forEach((peerId) => {
      const el = audioElsRef.current.get(peerId);
      const stream = remoteStreamsRef.current.get(peerId);
      if (el && stream && el.srcObject !== stream) {
        el.srcObject = stream;
        el.play().catch(() => {});
      }
    });
  }, [remotePeerIds]);

  // Connect to peers currently in voice (deterministic initiator: me.id < peer.userId)
  useEffect(() => {
    if (!inVoice) return;
    const activeIds = new Set(members.filter((m) => m.inVoice && m.userId !== me.id).map((m) => m.userId));

    // Drop departed peers
    for (const pid of [...peersRef.current.keys()]) {
      if (!activeIds.has(pid)) closePeer(pid);
    }

    // Create offers for peers where our ID sorts first
    activeIds.forEach(async (peerId) => {
      if (peersRef.current.has(peerId)) return;
      if (me.id < peerId) {
        const pc = ensurePeer(peerId);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignal(peerId, "offer", offer);
        } catch {}
      }
    });
  }, [inVoice, members, me.id, ensurePeer, closePeer, sendSignal]);

  // Poll WebRTC signals every 1.2s while in voice
  useEffect(() => {
    if (!inVoice) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch(`/api/rooms/${room.id}/signal?since=${signalCursorRef.current}`, { cache: "no-store" });
        if (!alive || !r.ok) return;
        const j = await r.json();
        if (j.ts) signalCursorRef.current = j.ts - 1000;
        for (const sig of j.signals || []) {
          if (!sig?.fromId || !sig?.payload) continue;
          let data;
          try { data = JSON.parse(sig.payload); } catch { continue; }
          const pc = ensurePeer(sig.fromId);
          if (sig.kind === "offer") {
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(data));
              const q = pendingIceRef.current.get(sig.fromId) || [];
              pendingIceRef.current.delete(sig.fromId);
              for (const c of q) {
                try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
              }
              const ans = await pc.createAnswer();
              await pc.setLocalDescription(ans);
              await sendSignal(sig.fromId, "answer", ans);
            } catch {}
          } else if (sig.kind === "answer") {
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(data));
              const q = pendingIceRef.current.get(sig.fromId) || [];
              pendingIceRef.current.delete(sig.fromId);
              for (const c of q) {
                try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
              }
            } catch {}
          } else if (sig.kind === "ice") {
            try {
              if (pc.remoteDescription && pc.remoteDescription.type) {
                await pc.addIceCandidate(new RTCIceCandidate(data));
              } else {
                const q = pendingIceRef.current.get(sig.fromId) || [];
                q.push(data);
                pendingIceRef.current.set(sig.fromId, q.slice(-30));
              }
            } catch {}
          }
        }
      } catch {}
    };
    tick();
    const timer = setInterval(tick, 1200);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [inVoice, room.id, ensurePeer, sendSignal]);

  // Cleanup voice call on unmount
  useEffect(() => {
    return () => {
      if (inVoiceRef.current) {
        peersRef.current.forEach((pc) => { try { pc.close(); } catch {} });
        if (localStreamRef.current) localStreamRef.current.getTracks().forEach((tr) => tr.stop());
        fetch(`/api/rooms/${room.id}?inVoice=0&muted=0`, { cache: "no-store" }).catch(() => {});
      }
    };
  }, [room.id]);

  // ================= Actions =================
  async function sendChat(e) {
    e?.preventDefault();
    const txt = chatText.trim();
    if (!txt || sendingMsg) return;
    setSendingMsg(true);
    setChatText("");
    try {
      const r = await fetch(`/api/rooms/${room.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "chat", text: txt }),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.message) setMessages((prev) => [...prev, j.message]);
      }
    } finally {
      setSendingMsg(false);
    }
  }

  async function sendQuickAction(text) {
    try {
      const r = await fetch(`/api/rooms/${room.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "chat", text }),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.message) setMessages((prev) => [...prev, j.message]);
      }
    } catch {}
  }

  async function sendEmoji(emoji) {
    const tempId = `local-${Date.now()}-${Math.random()}`;
    spawnEmojis([{ id: tempId, emoji, userName: me.name }]);
    try {
      const r = await fetch(`/api/rooms/${room.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "reaction", emoji }),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.reaction?.id) seenReactionsRef.current.add(j.reaction.id);
      }
    } catch {}
  }

  async function createPoll(e) {
    e.preventDefault();
    const options = pollOpts.map((o) => o.trim()).filter(Boolean);
    if (pollQ.trim().length < 2 || options.length < 2) return;
    const r = await fetch(`/api/rooms/${room.id}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "poll_create", question: pollQ.trim(), options }),
    });
    if (r.ok) {
      const j = await r.json();
      if (j.poll) setPolls((prev) => [j.poll, ...prev]);
      setPollQ("");
      setPollOpts(["", ""]);
      setPollOpen(false);
    }
  }

  async function votePoll(pollId, optionIndex) {
    const r = await fetch(`/api/rooms/${room.id}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "poll_vote", pollId, optionIndex }),
    });
    if (r.ok) {
      const j = await r.json();
      if (j.poll) setPolls((prev) => prev.map((p) => (p.id === pollId ? j.poll : p)));
    }
  }

  async function sendInvites() {
    if (!inviteSel.length || inviteBusy) return;
    setInviteBusy(true);
    setInviteMsg("");
    try {
      const r = await fetch(`/api/rooms/${room.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: inviteSel }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setInviteMsg(`✓ تم إرسال الدعوة لـ ${j.invited || inviteSel.length} عضو`);
        setInviteSel([]);
      } else {
        setInviteMsg(j.error || "تعذر إرسال الدعوة");
      }
    } finally {
      setInviteBusy(false);
    }
  }

  async function kickMember(userId, name) {
    const ok = await confirm({
      title: "إخراج عضو من الغرفة",
      message: `هل تريد إخراج «${name}» من الغرفة؟`,
      confirmText: "نعم، إخراج",
      danger: true,
    });
    if (!ok) return;
    const r = await fetch(`/api/rooms/${room.id}/invite?userId=${encodeURIComponent(userId)}`, { method: "DELETE" });
    if (r.ok) setMembers((prev) => prev.filter((m) => m.userId !== userId));
  }

  async function saveSettings(e) {
    e.preventDefault();
    setHostMsg("");
    const r = await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle.trim(),
        privacy: editPrivacy,
        allowGuestCtrl: editGuestCtrl,
      }),
    });
    const j = await r.json().catch(() => ({}));
    setHostMsg(r.ok ? "✓ تم حفظ إعدادات الغرفة" : j.error || "تعذر الحفظ");
  }

  async function switchEpisode() {
    if (!switchEpId) return;
    setHostMsg("");
    const r = await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ episodeId: switchEpId }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.room) {
      setRoom((prev) => ({ ...prev, ...j.room, currentTime: 0 }));
      setHostMsg("✓ تم تغيير الحلقة لكل الموجودين");
    } else {
      setHostMsg(j.error || "تعذر التغيير");
    }
  }

  async function switchCustomUrl() {
    if (!switchUrl.trim()) return;
    setHostMsg("");
    const r = await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoUrl: switchUrl.trim(), videoTitle: switchUrlTitle.trim() }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.room) {
      setRoom((prev) => ({ ...prev, ...j.room, currentTime: 0 }));
      setSwitchUrl("");
      setSwitchUrlTitle("");
      setHostMsg("✓ تم تشغيل الرابط الجديد للجميع");
    } else {
      setHostMsg(j.error || "الرابط غير صالح");
    }
  }

  async function deleteRoom() {
    const ok = await confirm({
      title: "إغلاق وحذف الغرفة",
      message: `متأكد إنك عايز تحذف غرفة «${room.title}» وتنهي السهرة للجميع؟`,
      confirmText: "متابعة",
      danger: true,
      doubleConfirm: true,
    });
    if (!ok) return;
    leaveVoice();
    await fetch(`/api/rooms/${room.id}`, { method: "DELETE" });
    router.push("/rooms");
  }

  function copyLink() {
    const url = typeof window !== "undefined" ? `${window.location.origin}/room/${room.id}` : `/room/${room.id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  }

  function copyCode() {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  if (roomError) {
    return (
      <div className="box" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
        <div style={{ fontSize: 46, marginBottom: 8 }}>🌙</div>
        <h3>{roomError}</h3>
        <Link href="/rooms" className="btn p" style={{ marginTop: 10 }}>العودة لغرف المشاهدة</Link>
      </div>
    );
  }

  return (
    <div className="room-page">
      {/* Hidden audio elements for WebRTC peers */}
      <div style={{ display: "none" }} aria-hidden="true">
        {remotePeerIds.map((pid) => (
          <audio
            key={pid}
            autoPlay
            playsInline
            ref={(el) => {
              if (el) {
                audioElsRef.current.set(pid, el);
                const stream = remoteStreamsRef.current.get(pid);
                if (stream && el.srcObject !== stream) el.srcObject = stream;
              } else {
                audioElsRef.current.delete(pid);
              }
            }}
          />
        ))}
      </div>

      {/* Top Room Header */}
      <div className="box room-header">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="row" style={{ margin: "0 0 4px", gap: 6, flexWrap: "wrap" }}>
            <span className="tag ok">🟢 {onlineCount} أونلاين</span>
            {voiceMembers.length > 0 && <span className="tag gold">🎙 {voiceMembers.length} في المكالمة</span>}
            <span className="tag">{PRIVACY_LABEL[room.privacy] || PRIVACY_LABEL.invite}</span>
            <button type="button" className="room-code-pill" onClick={copyCode} title="اضغط لنسخ الكود" dir="ltr">
              {copiedCode ? "✓ نُسخ" : `كود: ${room.code}`}
            </button>
          </div>
          <h2 style={{ margin: 0, fontSize: 20, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            🍿 {room.title}
          </h2>
          {room.videoTitle && <span className="hint" style={{ fontSize: 12.5 }}>🎬 {room.videoTitle}</span>}
        </div>

        <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap" }}>
          <button type="button" className="btn g s" onClick={copyLink}>
            {copiedLink ? "✓ تم النسخ" : "🔗 نسخ رابط الدعوة"}
          </button>
          {(me.isHost || me.isAdmin) && (
            <button type="button" className="btn c s" onClick={() => setTab("members")}>
              📨 دعوة أصحاب
            </button>
          )}
          <Link href="/rooms" className="btn g s">← الغرف</Link>
        </div>
      </div>

      {/* Live WebRTC Voice Call Bar */}
      <div className={"box room-voice-bar" + (inVoice ? " active" : "")}>
        <div className="row" style={{ margin: 0, gap: 10, flex: 1, minWidth: 0 }}>
          <span className={"room-voice-dot" + (inVoice ? " on" : "")}>{inVoice ? "🎙" : "🎧"}</span>
          <div style={{ minWidth: 0 }}>
            <b style={{ fontSize: 13.5, display: "block" }}>
              {inVoice ? (muted ? "أنت في المكالمة (المايك مكتوم)" : "أنت الآن في المكالمة الصوتية") : "المكالمة الصوتية للغرفة"}
            </b>
            <span className="hint" style={{ fontSize: 11.5 }}>
              {voiceErr ? (
                <span style={{ color: "#ff8ab3" }}>{voiceErr}</span>
              ) : voiceMembers.length > 0 ? (
                `متصل الآن: ${voiceMembers.map((m) => `${m.name}${m.muted ? " 🔇" : ""}`).join("، ")}`
              ) : (
                voiceStatus || "انضم للمكالمة واتكلم مع أصحابك لايف وأنتوا بتتفرجوا"
              )}
            </span>
          </div>
        </div>

        {voiceMembers.length > 0 && (
          <div className="room-voice-avs">
            {voiceMembers.slice(0, 6).map((vm) => (
              <div key={vm.userId} className={"room-voice-av" + (vm.muted ? " muted" : "")} title={vm.name}>
                <AvatarFrame src={vm.photo} name={vm.name} frameKey={vm.frameStyle} size={32} />
                <span className="rv-mic">{vm.muted ? "🔇" : "🎙"}</span>
              </div>
            ))}
          </div>
        )}

        <div className="row" style={{ margin: 0, gap: 6 }}>
          {!inVoice ? (
            <button type="button" className="btn p s" onClick={joinVoice}>
              📞 انضم للمكالمة
            </button>
          ) : (
            <>
              <button type="button" className={"btn s " + (muted ? "g" : "c")} onClick={toggleMute}>
                {muted ? "🔇 فتح المايك" : "🎙 كتم المايك"}
              </button>
              <button type="button" className="btn s" style={{ background: "#e11d48", color: "#fff" }} onClick={leaveVoice}>
                📵 إنهاء
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main 2-Column Room Stage */}
      <div className="room-layout">
        {/* Video Stage */}
        <div className="room-stage-col">
          <div className="room-stage">
            {!room.videoUrl ? (
              <div className="room-no-vid">
                <div style={{ fontSize: 48 }}>🎬</div>
                <b>لم يتم اختيار فيديو بعد</b>
                <p className="hint" style={{ margin: 0 }}>
                  {me.isHost ? "اختار حلقة أو رابط فيديو من تبويب ⚙️ التحكم." : "انتظر صاحب الغرفة يختار الحلقة."}
                </p>
              </div>
            ) : embedSrc ? (
              <iframe
                src={embedSrc}
                className="room-video-el"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                allowFullScreen
                title={room.videoTitle || room.title}
              />
            ) : (
              <video
                ref={videoRef}
                className="room-video-el"
                controls
                playsInline
                poster={room.videoPoster || undefined}
                onPlay={(e) => pushPlayback(true, e.currentTarget.currentTime)}
                onPause={(e) => pushPlayback(false, e.currentTarget.currentTime)}
                onSeeked={(e) => pushPlayback(!e.currentTarget.paused, e.currentTarget.currentTime)}
              />
            )}

            {/* Floating Live Emoji Overlay */}
            <div className="room-emoji-layer" aria-hidden="true">
              {floatingEmojis.map((fe) => (
                <div
                  key={fe.id}
                  className="room-emoji-float"
                  style={{ left: `${fe.left}%`, animationDuration: `${fe.dur}s` }}
                >
                  <span className="re-ic">{fe.emoji}</span>
                  {fe.userName && <small className="re-nm">{fe.userName}</small>}
                </div>
              ))}
            </div>
          </div>

          {/* Reaction & Sync Controls Bar */}
          <div className="box room-controls-bar">
            <div className="room-emoji-bar">
              {ROOM_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  className="room-emoji-btn"
                  onClick={() => sendEmoji(em)}
                  title={`أرسل ${em}`}
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap", justifyContent: "space-between", marginTop: 8 }}>
              <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="btn g s" onClick={() => sendQuickAction("✋ ثانية واحدة، استنوني!")}>
                  ✋ استنوني
                </button>
                <button type="button" className="btn g s" onClick={() => sendQuickAction("🔥 يلا نبدأ التشغيل!")}>
                  🔥 يلا نبدأ
                </button>
                <button type="button" className="btn g s" onClick={() => sendQuickAction("☕ فاصل سريع دقيقتين")}>
                  ☕ فاصل
                </button>
                <button type="button" className="btn g s" onClick={() => sendQuickAction("👏 المشهد ده أسطوري!")}>
                  👏 أسطوري
                </button>
              </div>
              <span className="hint" style={{ fontSize: 11.5 }}>
                {canControl
                  ? `👑 أنت متحكم بالتشغيل • ${fmtTime(room.currentTime)}`
                  : `🔒 تحكم صاحب الغرفة • ${fmtTime(room.currentTime)}`}
                {embedSrc && " • (فيديو مضمّن)"}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Side Panel */}
        <aside className="box room-side">
          <div className="room-tabs">
            <button type="button" className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}>
              💬 الشات
            </button>
            <button type="button" className={tab === "polls" ? "on" : ""} onClick={() => setTab("polls")}>
              📊 التصويت{polls.length > 0 ? ` (${polls.length})` : ""}
            </button>
            <button type="button" className={tab === "members" ? "on" : ""} onClick={() => setTab("members")}>
              👥 الأعضاء ({members.length})
            </button>
            {(me.isHost || me.isAdmin) && (
              <button type="button" className={tab === "ctrl" ? "on" : ""} onClick={() => setTab("ctrl")}>
                ⚙️ التحكم
              </button>
            )}
          </div>

          {/* CHAT TAB */}
          {tab === "chat" && (
            <div className="room-chat-wrap">
              <div className="room-chat-list">
                {messages.length === 0 && (
                  <p className="hint" style={{ textAlign: "center", marginTop: 24 }}>
                    ابدأ الكلام مع أصحابك هنا! 🍿
                  </p>
                )}
                {messages.map((m) =>
                  m.kind === "system" ? (
                    <div key={m.id} className="room-msg-sys">
                      {m.text}
                    </div>
                  ) : (
                    <div key={m.id} className={"room-msg" + (m.userId === me.id ? " mine" : "")}>
                      {m.userId !== me.id && (
                        <AvatarFrame src={m.userPhoto} name={m.userName} size={26} />
                      )}
                      <div className="room-msg-bubble">
                        {m.userId !== me.id && <b className="room-msg-name">{m.userName}</b>}
                        <p>{m.text}</p>
                        <small>
                          {new Date(m.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                        </small>
                      </div>
                    </div>
                  )
                )}
                <div ref={chatEndRef} />
              </div>

              <form className="room-chat-form" onSubmit={sendChat}>
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="اكتب رسالة للغرفة..."
                  maxLength={400}
                />
                <button className="btn p s" disabled={sendingMsg || !chatText.trim()}>
                  إرسال
                </button>
              </form>
            </div>
          )}

          {/* POLLS TAB */}
          {tab === "polls" && (
            <div className="room-panel-scroll">
              <button
                type="button"
                className={"btn s " + (pollOpen ? "g" : "c")}
                style={{ width: "100%", marginBottom: 10 }}
                onClick={() => setPollOpen((v) => !v)}
              >
                {pollOpen ? "✕ إلغاء" : "➕ عمل تصويت سريع"}
              </button>

              {pollOpen && (
                <form className="room-poll-form" onSubmit={createPoll}>
                  <input
                    value={pollQ}
                    onChange={(e) => setPollQ(e.target.value)}
                    placeholder="سؤال التصويت (مثال: نتفرج على إيه بعد كده؟)"
                    maxLength={120}
                    required
                  />
                  {pollOpts.map((opt, idx) => (
                    <input
                      key={idx}
                      value={opt}
                      onChange={(e) => setPollOpts((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))}
                      placeholder={`الخيار ${idx + 1}`}
                      maxLength={60}
                      required={idx < 2}
                    />
                  ))}
                  <div className="row" style={{ margin: 0, justifyContent: "space-between" }}>
                    {pollOpts.length < 4 && (
                      <button type="button" className="btn g s" onClick={() => setPollOpts((p) => [...p, ""])}>
                        + خيار
                      </button>
                    )}
                    <button className="btn p s">نشر التصويت</button>
                  </div>
                </form>
              )}

              {polls.length === 0 ? (
                <p className="hint" style={{ textAlign: "center" }}>مفيش تصويتات لسه — ابدأ أول تصويت!</p>
              ) : (
                polls.map((poll) => {
                  const myVote = poll.votes?.[me.id];
                  return (
                    <div key={poll.id} className="room-poll-card">
                      <b>{poll.question}</b>
                      <div className="room-poll-opts">
                        {poll.options.map((opt, idx) => {
                          const cnt = poll.counts?.[idx] || 0;
                          const pct = poll.total > 0 ? Math.round((cnt / poll.total) * 100) : 0;
                          const picked = Number(myVote) === idx;
                          return (
                            <button
                              key={idx}
                              type="button"
                              className={"room-poll-opt" + (picked ? " on" : "")}
                              onClick={() => votePoll(poll.id, idx)}
                            >
                              <span className="rp-bar" style={{ width: `${pct}%` }} />
                              <span className="rp-lbl">{picked ? "✓ " : ""}{opt}</span>
                              <span className="rp-pct">{pct}% ({cnt})</span>
                            </button>
                          );
                        })}
                      </div>
                      <small className="hint">إجمالي الأصوات: {poll.total}</small>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* MEMBERS & INVITE TAB */}
          {tab === "members" && (
            <div className="room-panel-scroll">
              <div className="room-share-box">
                <div className="row" style={{ margin: "0 0 6px", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>🔑 كود الغرفة:</span>
                  <button type="button" className="room-code-pill" onClick={copyCode} dir="ltr">
                    {copiedCode ? "✓ نُسخ" : room.code}
                  </button>
                </div>
                <button type="button" className="btn g s" style={{ width: "100%" }} onClick={copyLink}>
                  {copiedLink ? "✓ تم نسخ رابط الدعوة" : "🔗 نسخ رابط الدعوة المباشر"}
                </button>
              </div>

              <div className="room-members-list">
                {members.map((m) => (
                  <div key={m.userId} className="room-member-row">
                    <div className="room-member-av">
                      <AvatarFrame src={m.photo} name={m.name} frameKey={m.frameStyle} size={32} />
                      <span className={"rm-dot" + (m.online ? " on" : "")} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ fontSize: 13, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {m.name} {m.userId === room.hostId ? "👑" : ""}
                      </b>
                      <span className="hint" style={{ fontSize: 11 }}>
                        {m.online ? "متصل الآن" : "غير متصل"}
                        {m.inVoice ? (m.muted ? " • 🔇 في المكالمة" : " • 🎙 يتحدث") : ""}
                      </span>
                    </div>
                    {(me.isHost || me.isAdmin) && m.userId !== room.hostId && (
                      <button
                        type="button"
                        className="btn g s"
                        style={{ padding: "3px 8px", fontSize: 11, color: "#ff8ab3" }}
                        onClick={() => kickMember(m.userId, m.name)}
                        title="إخراج من الغرفة"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {(me.isHost || me.isAdmin) && (
                <div className="room-invite-more">
                  <b style={{ fontSize: 13, display: "block", marginBottom: 6 }}>📨 ابعت دعوة لناس تانية</b>
                  <input
                    value={inviteSearch}
                    onChange={(e) => setInviteSearch(e.target.value)}
                    placeholder="🔍 ابحث بالاسم..."
                    style={{ marginBottom: 6, padding: "6px 10px", fontSize: 12.5 }}
                  />
                  <div className="rooms-user-chips" style={{ maxHeight: 150 }}>
                    {invitableUsers.slice(0, 40).map((usr) => {
                      const sel = inviteSel.includes(usr.id);
                      return (
                        <button
                          key={usr.id}
                          type="button"
                          className={"rooms-user-chip" + (sel ? " on" : "")}
                          onClick={() =>
                            setInviteSel((prev) => (prev.includes(usr.id) ? prev.filter((x) => x !== usr.id) : [...prev, usr.id]))
                          }
                        >
                          <AvatarFrame src={usr.photo} name={usr.name} frameKey={usr.frameStyle} size={22} />
                          <span>{usr.name}</span>
                          <small>{sel ? "✓" : "+"}</small>
                        </button>
                      );
                    })}
                    {invitableUsers.length === 0 && (
                      <span className="hint" style={{ fontSize: 11.5 }}>كل الأعضاء المتاحين بالفعل في الغرفة أو لا توجد نتائج.</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn p s"
                    style={{ width: "100%", marginTop: 8 }}
                    disabled={!inviteSel.length || inviteBusy}
                    onClick={sendInvites}
                  >
                    {inviteBusy ? "جاري الإرسال..." : `📨 إرسال الدعوة (${inviteSel.length})`}
                  </button>
                  {inviteMsg && <small className="hint" style={{ display: "block", marginTop: 6, color: "#4ade80" }}>{inviteMsg}</small>}
                </div>
              )}
            </div>
          )}

          {/* HOST CONTROLS TAB */}
          {tab === "ctrl" && (me.isHost || me.isAdmin) && (
            <div className="room-panel-scroll">
              <div className="room-ctrl-block">
                <b style={{ fontSize: 13, display: "block", marginBottom: 6 }}>🔄 تغيير الحلقة</b>
                <select value={switchEpId} onChange={(e) => setSwitchEpId(e.target.value)}>
                  {episodes.map((ep) => (
                    <option key={ep.id} value={ep.id}>{ep.label}</option>
                  ))}
                </select>
                <button type="button" className="btn c s" style={{ width: "100%", marginTop: 6 }} onClick={switchEpisode}>
                  تشغيل الحلقة المختارة
                </button>
              </div>

              <div className="room-ctrl-block">
                <b style={{ fontSize: 13, display: "block", marginBottom: 6 }}>🔗 تشغيل رابط خارجي</b>
                <input
                  value={switchUrl}
                  onChange={(e) => setSwitchUrl(e.target.value)}
                  placeholder="https://..."
                  dir="ltr"
                  style={{ marginBottom: 6 }}
                />
                <input
                  value={switchUrlTitle}
                  onChange={(e) => setSwitchUrlTitle(e.target.value)}
                  placeholder="عنوان الفيديو (اختياري)"
                  maxLength={120}
                />
                <button type="button" className="btn c s" style={{ width: "100%", marginTop: 6 }} onClick={switchCustomUrl}>
                  تشغيل الرابط
                </button>
              </div>

              <form className="room-ctrl-block" onSubmit={saveSettings}>
                <b style={{ fontSize: 13, display: "block", marginBottom: 6 }}>⚙️ إعدادات الغرفة</b>
                <label className="hint">اسم الغرفة</label>
                <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={80} required />

                <label className="hint" style={{ marginTop: 6, display: "block" }}>الخصوصية</label>
                <select value={editPrivacy} onChange={(e) => setEditPrivacy(e.target.value)}>
                  {ROOM_PRIVACY.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>

                <label className="rooms-check" style={{ marginTop: 8 }}>
                  <input
                    type="checkbox"
                    checked={editGuestCtrl}
                    onChange={(e) => setEditGuestCtrl(e.target.checked)}
                  />
                  <span>السماح للأعضاء بالتحكم في التشغيل</span>
                </label>

                <button className="btn p s" style={{ width: "100%", marginTop: 8 }}>حفظ الإعدادات</button>
              </form>

              {hostMsg && <p className="hint" style={{ color: "#4ade80", textAlign: "center" }}>{hostMsg}</p>}

              <button
                type="button"
                className="btn s"
                style={{ width: "100%", marginTop: 8, background: "#7f1d1d", color: "#fff", border: "1px solid #ef4444" }}
                onClick={deleteRoom}
              >
                🗑️ إغلاق وحذف الغرفة
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
