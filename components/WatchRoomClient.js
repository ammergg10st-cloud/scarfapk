"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AvatarFrame from "./AvatarFrame";
import { useConfirm } from "./ConfirmProvider";
import {
  DEFAULT_ICE_SERVERS,
  ROOM_EMOJIS,
  ROOM_PRIVACY,
  ROOM_SOUNDS,
  playRoomSound,
  roomEmbedUrl,
} from "@/lib/rooms.mjs";

const PRIVACY_LABEL = {
  public: "🌍 عامة",
  link: "🔗 برابط / كود",
  invite: "🔒 مقفولة / بدعوة",
};

const PEER_STATE_META = {
  connecting: { label: "جاري الربط...", color: "#facc15" },
  connected: { label: "متصل ✓", color: "#4ade80" },
  disconnected: { label: "انقطع مؤقتًا", color: "#fb923c" },
  failed: { label: "فشل الربط", color: "#f87171" },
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

function unlockAudioContext() {
  if (typeof window === "undefined") return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = window.__scarfAudioCtx || new AC();
    window.__scarfAudioCtx = ctx;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    // Tiny silent buffer unlock for iOS Safari / Android WebView
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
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
  const [cinemaMode, setCinemaMode] = useState(false);

  // Countdown 3-2-1-GO & Ready Check overlays
  const [countdown, setCountdown] = useState(null); // 3 | 2 | 1 | "GO!" | null
  const [readyBanner, setReadyBanner] = useState(false);
  const [sfxToast, setSfxToast] = useState(null); // { icon, label, by }

  // Sync indicator
  const [syncDrift, setSyncDrift] = useState(0);

  // Side panel tab
  const [tab, setTab] = useState("chat");
  const [chatText, setChatText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  // Voice Note (Walkie-Talkie fallback for strict 4G/5G NATs)
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recErr, setRecErr] = useState("");
  const mediaRecRef = useRef(null);
  const recChunksRef = useRef([]);
  const recTimerRef = useRef(null);

  // Pin note
  const [pinDraft, setPinDraft] = useState(initialData.room.pinnedNote?.text || "");
  const [pinBusy, setPinBusy] = useState(false);

  // Poll creation
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQ, setPollQ] = useState("");
  const [pollOpts, setPollOpts] = useState(["", ""]);

  // Invite friends inside room
  const [inviteSearch, setInviteSearch] = useState("");
  const [inviteSel, setInviteSel] = useState([]);
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState(false);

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
  const pollRoomNowRef = useRef(null);
  const pollSignalNowRef = useRef(null);
  const countdownTimerRef = useRef(null);

  // WebRTC Voice Call state & refs
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speakerVol, setSpeakerVol] = useState(1);
  const [voiceErr, setVoiceErr] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [remotePeerIds, setRemotePeerIds] = useState([]);
  const [peerStates, setPeerStates] = useState({}); // peerId -> connecting|connected|disconnected|failed
  const [speakingMap, setSpeakingMap] = useState({}); // userId -> boolean
  const [micLevel, setMicLevel] = useState(0); // 0..100
  const [hasTurn, setHasTurn] = useState(false);
  const [showVoiceTools, setShowVoiceTools] = useState(false);

  const iceServersRef = useRef(DEFAULT_ICE_SERVERS);
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> RTCPeerConnection
  const remoteStreamsRef = useRef(new Map()); // peerId -> MediaStream
  const pendingIceRef = useRef(new Map()); // peerId -> RTCIceCandidateInit[]
  const audioElsRef = useRef(new Map()); // peerId -> <audio>
  const analyserMapRef = useRef(new Map()); // userId -> { analyser, data, src }
  const meterTimerRef = useRef(null);
  const inVoiceRef = useRef(false);
  const mutedRef = useRef(false);
  const speakerVolRef = useRef(1);
  const isHostRef = useRef(me.isHost || me.isAdmin);
  const canControlRef = useRef(me.isHost || me.isAdmin || room.allowGuestCtrl);

  useEffect(() => {
    inVoiceRef.current = inVoice;
    if (typeof window !== "undefined") window.__scarfInVoice = inVoice;
    return () => {
      if (typeof window !== "undefined" && !inVoiceRef.current) window.__scarfInVoice = false;
    };
  }, [inVoice]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => {
    speakerVolRef.current = speakerVol;
    audioElsRef.current.forEach((el) => {
      if (el) {
        try { el.volume = speakerVol; } catch {}
      }
    });
  }, [speakerVol]);

  const canControl = me.isHost || me.isAdmin || room.allowGuestCtrl;
  useEffect(() => { canControlRef.current = canControl; }, [canControl]);
  const embedSrc = useMemo(() => roomEmbedUrl(room.videoUrl || ""), [room.videoUrl]);
  const isHls = !embedSrc && /\.m3u8(\?|$)/i.test(room.videoUrl || "");
  const onlineCount = useMemo(() => members.filter((m) => m.online).length, [members]);
  const voiceMembers = useMemo(() => members.filter((m) => m.inVoice), [members]);
  const otherVoicePeers = useMemo(() => voiceMembers.filter((m) => m.userId !== me.id), [voiceMembers, me.id]);
  const memberMap = useMemo(() => {
    const map = new Map();
    for (const m of members) map.set(m.userId, m);
    return map;
  }, [members]);

  const invitableUsers = useMemo(() => {
    const memberSet = new Set(members.map((m) => m.userId));
    const q = inviteSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (memberSet.has(u.id)) return false;
      if (!q) return true;
      return (u.name || "").toLowerCase().includes(q);
    });
  }, [allUsers, members, inviteSearch]);

  // Trigger dramatic 3..2..1..GO overlay + beep + synced auto-play
  const triggerCountdownLocal = useCallback(() => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    let n = 3;
    setCountdown(3);
    playRoomSound("tick", speakerVolRef.current * 0.7);
    countdownTimerRef.current = setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCountdown(n);
        playRoomSound("tick", speakerVolRef.current * 0.7);
      } else if (n === 0) {
        setCountdown("GO!");
        playRoomSound("go", speakerVolRef.current * 0.8);
        if (canControlRef.current && videoRef.current && videoRef.current.paused) {
          videoRef.current.play().catch(() => {});
        }
      } else {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
        setCountdown(null);
      }
    }, 950);
  }, []);

  // Spawn floating emojis / SFX / control events received from room polling
  const handleRoomEvents = useCallback((list) => {
    if (!Array.isArray(list) || !list.length) return;
    const fresh = [];
    for (const r of list) {
      if (!r?.id || seenReactionsRef.current.has(r.id)) continue;
      seenReactionsRef.current.add(r.id);
      if (seenReactionsRef.current.size > 250) {
        const first = seenReactionsRef.current.values().next().value;
        seenReactionsRef.current.delete(first);
      }

      const val = String(r.emoji || "");
      if (val.startsWith("sfx:")) {
        const meta = ROOM_SOUNDS.find((s) => s.key === val);
        playRoomSound(val, speakerVolRef.current * 0.75);
        if (meta) {
          setSfxToast({ id: r.id, icon: meta.icon, label: meta.label, by: r.userName || "" });
          setTimeout(() => {
            setSfxToast((cur) => (cur?.id === r.id ? null : cur));
          }, 2200);
        }
        fresh.push({
          id: r.id,
          emoji: meta?.icon || "🔊",
          userName: `${r.userName || ""} • ${meta?.label || "صوت"}`,
          left: 16 + Math.random() * 68,
          dur: 2.5,
        });
        continue;
      }
      if (val === "ctrl:countdown") {
        triggerCountdownLocal();
        continue;
      }
      if (val === "ctrl:ready") {
        setReadyBanner(true);
        playRoomSound("tick", speakerVolRef.current * 0.55);
        continue;
      }

      fresh.push({
        id: r.id,
        emoji: val,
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
  }, [triggerCountdownLocal]);

  // Load ICE servers (STUN + optional TURN) once on mount
  useEffect(() => {
    fetch("/api/rooms/ice", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (Array.isArray(j?.iceServers) && j.iceServers.length > 0) {
          iceServersRef.current = j.iceServers;
        }
        setHasTurn(Boolean(j?.hasTurn));
      })
      .catch(() => {});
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
  const syncVideoToRoom = useCallback((r, force = false) => {
    const v = videoRef.current;
    if (!v || embedSrc) return;
    if (!force && Date.now() - lastPushRef.current < 1200) return;

    const targetTime = Number(r.currentTime || 0);
    const drift = Math.abs((v.currentTime || 0) - targetTime);
    setSyncDrift(Number.isFinite(drift) ? Math.round(drift) : 0);

    if (Number.isFinite(targetTime) && targetTime >= 0 && (force || drift > 2.2)) {
      applyingRemoteRef.current = true;
      try { v.currentTime = targetTime; } catch {}
      setSyncDrift(0);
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

  // Poll room state every 3.5s (and skip polling while tab is hidden unless in voice)
  useEffect(() => {
    let active = true;
    const poll = async (force = false) => {
      if (!force && typeof document !== "undefined" && document.visibilityState !== "visible" && !inVoiceRef.current) {
        return;
      }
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
        setRoom(j.room);
        setMembers(j.members || []);
        setMessages(j.messages || []);
        setPolls(j.polls || []);
        handleRoomEvents(j.reactions || []);
        if (!j.room.closed) syncVideoToRoom(j.room);
      } catch {}
    };
    const onVis = () => {
      if (document.visibilityState === "visible") poll(true);
    };
    pollRoomNowRef.current = () => poll(true);
    const timer = setInterval(() => poll(false), 3500);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [room.id, handleRoomEvents, syncVideoToRoom]);

  // Auto-scroll chat when new messages arrive
  useEffect(() => {
    if (messages.length > lastMsgCountRef.current && tab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    lastMsgCountRef.current = messages.length;
  }, [messages.length, tab]);

  // ================= WebRTC Audio Level Metering =================
  const attachAnalyser = useCallback((userId, stream) => {
    if (!stream || typeof window === "undefined") return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = window.__scarfAudioCtx || new AC();
      window.__scarfAudioCtx = ctx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const prev = analyserMapRef.current.get(userId);
      if (prev?.src) {
        try { prev.src.disconnect(); } catch {}
      }
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      src.connect(analyser);
      analyserMapRef.current.set(userId, { analyser, data: new Uint8Array(analyser.frequencyBinCount), src });
    } catch {}
  }, []);

  const detachAnalyser = useCallback((userId) => {
    const item = analyserMapRef.current.get(userId);
    if (item?.src) {
      try { item.src.disconnect(); } catch {}
    }
    analyserMapRef.current.delete(userId);
  }, []);

  useEffect(() => {
    if (!inVoice) {
      setMicLevel(0);
      setSpeakingMap({});
      if (meterTimerRef.current) {
        clearInterval(meterTimerRef.current);
        meterTimerRef.current = null;
      }
      return;
    }
    meterTimerRef.current = setInterval(() => {
      const nextSpeak = {};
      analyserMapRef.current.forEach(({ analyser, data }, uid) => {
        try {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          if (uid === me.id) {
            const pct = mutedRef.current ? 0 : Math.min(100, Math.round(avg * 2.8));
            setMicLevel(pct);
            nextSpeak[uid] = pct > 10;
          } else {
            nextSpeak[uid] = avg > 6;
          }
        } catch {}
      });
      setSpeakingMap(nextSpeak);
    }, 120);
    return () => {
      if (meterTimerRef.current) {
        clearInterval(meterTimerRef.current);
        meterTimerRef.current = null;
      }
    };
  }, [inVoice, me.id]);

  // ================= WebRTC Mesh Voice Call =================
  const tryPlayAudioEl = useCallback((el, stream) => {
    if (!el || !stream) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    el.muted = false;
    el.volume = speakerVolRef.current;
    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        setAutoplayBlocked(false);
      }).catch((err) => {
        if (err?.name === "NotAllowedError") {
          setAutoplayBlocked(true);
        }
      });
    }
  }, []);

  const unlockRemoteAudios = useCallback(() => {
    unlockAudioContext();
    setAutoplayBlocked(false);
    audioElsRef.current.forEach((el, pid) => {
      const stream = remoteStreamsRef.current.get(pid);
      if (el && stream) tryPlayAudioEl(el, stream);
    });
  }, [tryPlayAudioEl]);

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
    detachAnalyser(peerId);
    setRemotePeerIds((prev) => prev.filter((id) => id !== peerId));
    setPeerStates((prev) => {
      const cp = { ...prev };
      delete cp[peerId];
      return cp;
    });
  }, [detachAnalyser]);

  const setPeerState = useCallback((peerId, state) => {
    setPeerStates((prev) => (prev[peerId] === state ? prev : { ...prev, [peerId]: state }));
  }, []);

  const ensurePeer = useCallback((peerId) => {
    if (peersRef.current.has(peerId)) return peersRef.current.get(peerId);
    const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
    setPeerState(peerId, "connecting");

    const local = localStreamRef.current;
    if (local) {
      local.getAudioTracks().forEach((tr) => {
        try { pc.addTrack(tr, local); } catch {}
      });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) sendSignal(peerId, "ice", ev.candidate.toJSON());
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      remoteStreamsRef.current.set(peerId, stream);
      attachAnalyser(peerId, stream);
      const el = audioElsRef.current.get(peerId);
      if (el) tryPlayAudioEl(el, stream);
      setRemotePeerIds((prev) => (prev.includes(peerId) ? prev : [...prev, peerId]));
      setPeerState(peerId, "connected");
    };

    const handleState = () => {
      const st = pc.connectionState || pc.iceConnectionState;
      if (st === "connected" || st === "completed") {
        setPeerState(peerId, "connected");
        setVoiceErr("");
      } else if (st === "connecting" || st === "checking" || st === "new") {
        setPeerState(peerId, "connecting");
      } else if (st === "disconnected") {
        setPeerState(peerId, "disconnected");
        // Try ICE restart after brief grace
        setTimeout(async () => {
          if (peersRef.current.get(peerId) !== pc) return;
          if (["disconnected", "failed"].includes(pc.iceConnectionState) && me.id < peerId) {
            try {
              const offer = await pc.createOffer({ iceRestart: true });
              await pc.setLocalDescription(offer);
              await sendSignal(peerId, "offer", offer);
            } catch {}
          }
        }, 3000);
      } else if (st === "failed") {
        setPeerState(peerId, "failed");
        if (me.id < peerId) {
          pc.createOffer({ iceRestart: true })
            .then((offer) => pc.setLocalDescription(offer).then(() => sendSignal(peerId, "offer", offer)))
            .catch(() => {});
        }
      } else if (st === "closed") {
        closePeer(peerId);
      }
    };
    pc.onconnectionstatechange = handleState;
    pc.oniceconnectionstatechange = handleState;

    peersRef.current.set(peerId, pc);
    return pc;
  }, [sendSignal, closePeer, attachAnalyser, tryPlayAudioEl, setPeerState, me.id]);

  const leaveVoice = useCallback(() => {
    inVoiceRef.current = false;
    setInVoice(false);
    setVoiceStatus("");
    setAutoplayBlocked(false);
    if (typeof window !== "undefined") window.__scarfInVoice = false;
    peersRef.current.forEach((pc) => {
      try { pc.close(); } catch {}
    });
    peersRef.current.clear();
    remoteStreamsRef.current.clear();
    pendingIceRef.current.clear();
    analyserMapRef.current.forEach((_, uid) => detachAnalyser(uid));
    setRemotePeerIds([]);
    setPeerStates({});
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    fetch(`/api/rooms/${room.id}?inVoice=0&muted=0`, { cache: "no-store", keepalive: true }).catch(() => {});
  }, [room.id, detachAnalyser]);

  const joinVoice = useCallback(async () => {
    setVoiceErr("");
    unlockAudioContext(); // Must run inside user click gesture!
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceErr("المتصفح لا يدعم المكالمة الصوتية هنا — افتح الموقع من Chrome أو Safari عبر HTTPS.");
      return;
    }
    setVoiceStatus("جاري فتح المايكروفون...");
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
      } catch (constraintErr) {
        // Fallback for older Android/headset drivers that reject detailed audio constraints
        if (constraintErr?.name === "OverconstrainedError" || constraintErr?.name === "TypeError") {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } else {
          throw constraintErr;
        }
      }

      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack || audioTrack.readyState !== "live") {
        throw new Error("no-track");
      }

      localStreamRef.current = stream;
      attachAnalyser(me.id, stream);
      inVoiceRef.current = true;
      mutedRef.current = false;
      setMuted(false);
      setInVoice(true);
      setVoiceStatus("متصل بالمكالمة");
      if (typeof window !== "undefined") window.__scarfInVoice = true;
      playRoomSound("tick", 0.35);

      await fetch(`/api/rooms/${room.id}?inVoice=1&muted=0`, { cache: "no-store" }).catch(() => {});
      pollRoomNowRef.current?.();
      pollSignalNowRef.current?.();
    } catch (err) {
      setVoiceStatus("");
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setVoiceErr("تم رفض صلاحية المايكروفون — اسمح بالمايك من إعدادات المتصفح واضغط تاني.");
      } else if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        setVoiceErr("مفيش مايكروفون متصل بالجهاز.");
      } else {
        setVoiceErr("تعذر تشغيل المايكروفون — جرّب إعادة تحميل الصفحة أو استخدام الفويس نوت في الشات.");
      }
    }
  }, [room.id, me.id, attachAnalyser]);

  const reconnectVoice = useCallback(async () => {
    unlockRemoteAudios();
    setVoiceErr("");
    setVoiceStatus("جاري إعادة ربط الصوت...");
    // Close existing peer connections and rebuild cleanly
    [...peersRef.current.keys()].forEach((pid) => closePeer(pid));
    const others = members.filter((m) => m.inVoice && m.userId !== me.id).map((m) => m.userId);
    for (const pid of others) {
      if (me.id < pid) {
        const pc = ensurePeer(pid);
        try {
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
          await sendSignal(pid, "offer", offer);
        } catch {}
      }
    }
    setVoiceStatus("متصل بالمكالمة");
    pollSignalNowRef.current?.();
  }, [unlockRemoteAudios, closePeer, members, me.id, ensurePeer, sendSignal]);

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
      if (el && stream) tryPlayAudioEl(el, stream);
    });
  }, [remotePeerIds, tryPlayAudioEl]);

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

  // Poll WebRTC signals every 1.1s ONLY while in voice AND another peer is present
  useEffect(() => {
    if (!inVoice || otherVoicePeers.length === 0) return;
    let alive = true;
    let running = false;

    const tick = async () => {
      if (!alive || running) return;
      running = true;
      try {
        const r = await fetch(`/api/rooms/${room.id}/signal`, { cache: "no-store" });
        if (!alive || !r.ok) return;
        const j = await r.json();
        for (const sig of j.signals || []) {
          if (!sig?.fromId || !sig?.payload) continue;
          let data;
          try { data = JSON.parse(sig.payload); } catch { continue; }
          const pc = ensurePeer(sig.fromId);
          const isPolite = me.id > sig.fromId;

          if (sig.kind === "offer") {
            try {
              const offerCollision = pc.signalingState !== "stable";
              if (offerCollision) {
                if (!isPolite) continue; // impolite peer ignores colliding offer
                await pc.setLocalDescription({ type: "rollback" }).catch(() => {});
              }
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
              if (pc.signalingState === "have-local-offer") {
                await pc.setRemoteDescription(new RTCSessionDescription(data));
                const q = pendingIceRef.current.get(sig.fromId) || [];
                pendingIceRef.current.delete(sig.fromId);
                for (const c of q) {
                  try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
                }
              }
            } catch {}
          } else if (sig.kind === "ice") {
            try {
              if (pc.remoteDescription && pc.remoteDescription.type) {
                await pc.addIceCandidate(new RTCIceCandidate(data));
              } else {
                const q = pendingIceRef.current.get(sig.fromId) || [];
                q.push(data);
                pendingIceRef.current.set(sig.fromId, q.slice(-40));
              }
            } catch {}
          }
        }
      } catch {} finally {
        running = false;
      }
    };

    pollSignalNowRef.current = tick;
    tick();
    const timer = setInterval(tick, 1100);
    return () => {
      alive = false;
      pollSignalNowRef.current = null;
      clearInterval(timer);
    };
  }, [inVoice, otherVoicePeers.length, room.id, me.id, ensurePeer, sendSignal]);

  // Clean up on tab close / unmount
  useEffect(() => {
    const onPageHide = () => {
      if (inVoiceRef.current) {
        fetch(`/api/rooms/${room.id}?inVoice=0&muted=0`, { cache: "no-store", keepalive: true }).catch(() => {});
      }
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (inVoiceRef.current) {
        if (typeof window !== "undefined") window.__scarfInVoice = false;
        peersRef.current.forEach((pc) => { try { pc.close(); } catch {} });
        if (localStreamRef.current) localStreamRef.current.getTracks().forEach((tr) => tr.stop());
        fetch(`/api/rooms/${room.id}?inVoice=0&muted=0`, { cache: "no-store", keepalive: true }).catch(() => {});
      }
    };
  }, [room.id]);

  // ================= Chat, Voice Notes, Soundboard & Controls =================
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

  // Record & send short voice note (max 9s, works on ALL mobile networks!)
  async function startVoiceNote() {
    setRecErr("");
    unlockAudioContext();
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecErr("التسجيل الصوتي غير مدعوم على هذا المتصفح.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 24000 }) : new MediaRecorder(stream);
      recChunksRef.current = [];
      mediaRecRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recChunksRef.current, { type: mr.mimeType || "audio/webm" });
        if (blob.size < 400) return;
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || "");
          if (dataUrl.length > 255000) {
            setRecErr("التسجيل طويل شوية — سجّل رسالة أقصر (أقل من 9 ثوانٍ).");
            return;
          }
          const r = await fetch(`/api/rooms/${room.id}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "voice", audio: dataUrl }),
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.message) {
            setMessages((prev) => [...prev, j.message]);
          } else {
            setRecErr(j.error || "تعذر إرسال الرسالة الصوتية");
          }
        };
        reader.readAsDataURL(blob);
      };

      mr.start();
      setRecording(true);
      setRecSec(0);
      recTimerRef.current = setInterval(() => {
        setRecSec((prev) => {
          if (prev + 1 >= 9) {
            stopVoiceNote();
            return 9;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setRecErr("اسمح بصلاحية المايكروفون لتسجيل رسالة صوتية.");
    }
  }

  function stopVoiceNote() {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setRecording(false);
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      try { mediaRecRef.current.stop(); } catch {}
    }
  }

  async function sendEmoji(emoji) {
    const tempId = `local-${Date.now()}-${Math.random()}`;
    handleRoomEvents([{ id: tempId, emoji, userName: me.name }]);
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

  async function sendSound(soundKey) {
    unlockAudioContext();
    const tempId = `local-sfx-${Date.now()}-${Math.random()}`;
    handleRoomEvents([{ id: tempId, emoji: soundKey, userName: me.name }]);
    try {
      const r = await fetch(`/api/rooms/${room.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "sfx", sound: soundKey }),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.reaction?.id) seenReactionsRef.current.add(j.reaction.id);
      }
    } catch {}
  }

  async function sendCtrlEvent(event) {
    unlockAudioContext();
    const tempId = `local-ctrl-${Date.now()}`;
    handleRoomEvents([{ id: tempId, emoji: event, userName: me.name }]);
    try {
      const r = await fetch(`/api/rooms/${room.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "ctrl", event }),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.reaction?.id) seenReactionsRef.current.add(j.reaction.id);
      }
    } catch {}
  }

  async function savePinNote(e) {
    e?.preventDefault();
    setPinBusy(true);
    try {
      const r = await fetch(`/api/rooms/${room.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "pin", text: pinDraft.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setRoom((prev) => ({ ...prev, pinnedNote: j.pinnedNote || null }));
        setHostMsg(j.pinnedNote ? "✓ تم تثبيت الرسالة فوق الشات" : "✓ تم إزالة الرسالة المثبتة");
      }
    } finally {
      setPinBusy(false);
    }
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

  async function nudgeOffline() {
    if (nudgeBusy) return;
    setNudgeBusy(true);
    setInviteMsg("");
    try {
      const r = await fetch(`/api/rooms/${room.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "nudge" }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setInviteMsg(j.nudged > 0 ? `🔔 تم إرسال تذكير لـ ${j.nudged} عضو غير متصل` : j.message || "كل المدعوين أونلاين!");
      } else {
        setInviteMsg(j.error || "تعذر الإرسال");
      }
    } finally {
      setNudgeBusy(false);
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

  async function toggleRoomLock() {
    const nextPrivacy = room.privacy === "invite" ? "public" : "invite";
    const r = await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ privacy: nextPrivacy }),
    });
    if (r.ok) {
      setRoom((prev) => ({ ...prev, privacy: nextPrivacy }));
      setEditPrivacy(nextPrivacy);
      setHostMsg(nextPrivacy === "invite" ? "🔒 تم قفل الغرفة ضد دخول أي شخص جديد" : "🔓 تم فتح الغرفة للجميع");
    }
  }

  async function toggleRoomClosed() {
    const closing = !room.closed;
    if (closing) {
      const ok = await confirm({
        title: "إغلاق الغرفة (إنهاء السهرة)",
        message: `عايز تقفل غرفة «${room.title}» دلوقتي؟ الأعضاء هيخرجوا وتقدر تعيد فتحها تاني في أي وقت.`,
        confirmText: "🌙 إغلاق الغرفة",
        danger: true,
      });
      if (!ok) return;
      if (inVoiceRef.current) leaveVoice();
    }
    const r = await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ closed: closing }),
    });
    if (r.ok) {
      setRoom((prev) => ({ ...prev, closed: closing, isPlaying: false }));
      setHostMsg(closing ? "🌙 تم إغلاق الغرفة بنجاح" : "🔓 تم إعادة فتح الغرفة!");
    }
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
    if (r.ok) {
      setRoom((prev) => ({ ...prev, title: editTitle.trim(), privacy: editPrivacy, allowGuestCtrl: editGuestCtrl }));
      setHostMsg("✓ تم حفظ إعدادات الغرفة");
    } else {
      setHostMsg(j.error || "تعذر الحفظ");
    }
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
      title: "حذف الغرفة نهائيًا",
      message: `متأكد إنك عايز تحذف غرفة «${room.title}» نهائيًا من الموقع؟`,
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

  const connectedPeerCount = otherVoicePeers.filter((p) => peerStates[p.userId] === "connected").length;
  const failedPeerCount = otherVoicePeers.filter((p) => peerStates[p.userId] === "failed").length;

  return (
    <div className={"room-page" + (cinemaMode ? " cinema" : "")}>
      {/* Cinema lights-out backdrop */}
      {cinemaMode && <div className="room-cinema-dim" onClick={() => setCinemaMode(false)} />}

      {/* Off-screen accessible audio elements (NOT display:none so mobile browsers play audio reliably!) */}
      <div className="room-audio-sink" aria-hidden="true">
        {remotePeerIds.map((pid) => (
          <audio
            key={pid}
            autoPlay
            playsInline
            muted={false}
            ref={(el) => {
              if (el) {
                audioElsRef.current.set(pid, el);
                const stream = remoteStreamsRef.current.get(pid);
                if (stream) tryPlayAudioEl(el, stream);
              } else {
                audioElsRef.current.delete(pid);
              }
            }}
          />
        ))}
      </div>

      {/* Closed Room Host Banner */}
      {room.closed && (me.isHost || me.isAdmin) && (
        <div className="box room-closed-banner">
          <div>
            <b>🌙 الغرفة مغلقة حاليًا</b>
            <span className="hint" style={{ display: "block", fontSize: 12 }}>
              لا يمكن للأعضاء الدخول الآن. تقدر تعيد فتح الغرفة وتكمل السهرة أو تحذفها نهائيًا.
            </span>
          </div>
          <div className="row" style={{ margin: 0, gap: 6 }}>
            <button type="button" className="btn c s" onClick={toggleRoomClosed}>🔓 إعادة فتح الغرفة</button>
            <button type="button" className="btn s" style={{ background: "#7f1d1d", color: "#fff" }} onClick={deleteRoom}>🗑️ حذف نهائي</button>
          </div>
        </div>
      )}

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
          <button
            type="button"
            className={"btn s " + (cinemaMode ? "c" : "g")}
            onClick={() => setCinemaMode((v) => !v)}
            title="وضع السينما"
          >
            {cinemaMode ? "💡 تشغيل الأنوار" : "🎬 وضع السينما"}
          </button>
          <button type="button" className="btn g s" onClick={copyLink}>
            {copiedLink ? "✓ تم النسخ" : "🔗 نسخ رابط"}
          </button>
          {(me.isHost || me.isAdmin) && (
            <>
              <button
                type="button"
                className={"btn s " + (room.privacy === "invite" ? "c" : "g")}
                onClick={toggleRoomLock}
                title={room.privacy === "invite" ? "اضغط لفتح الغرفة للجميع" : "قفل الغرفة ضد دخول جدد"}
              >
                {room.privacy === "invite" ? "🔓 فتح للجميع" : "🔒 قفل الدخول"}
              </button>
              <button
                type="button"
                className="btn s"
                style={{ background: room.closed ? "#065f46" : "#7f1d1d", color: "#fff", border: "1px solid #ffffff26" }}
                onClick={toggleRoomClosed}
              >
                {room.closed ? "🔓 فتح الروم" : "🌙 قفل الروم"}
              </button>
            </>
          )}
          <Link href="/rooms" className="btn g s">← الغرف</Link>
        </div>
      </div>

      {/* Live WebRTC Voice Call Bar */}
      <div className={"box room-voice-bar" + (inVoice ? " active" : "")}>
        <div className="row" style={{ margin: 0, gap: 10, flex: 1, minWidth: 220 }}>
          <span className={"room-voice-dot" + (inVoice ? " on" : "") + (speakingMap[me.id] ? " speaking" : "")}>
            {inVoice ? (muted ? "🔇" : "🎙") : "🎧"}
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <b style={{ fontSize: 13.5, display: "block" }}>
              {inVoice
                ? muted
                  ? "أنت في المكالمة (المايك مكتوم)"
                  : otherVoicePeers.length === 0
                  ? "أنت وحدك في المكالمة — خلي صحابك ينضموا"
                  : connectedPeerCount > 0
                  ? `متصل صوتيًا مع ${connectedPeerCount} / ${otherVoicePeers.length} ✓`
                  : "جاري ربط الصوت مع الأعضاء..."
                : "المكالمة الصوتية للغرفة"}
            </b>
            <span className="hint" style={{ fontSize: 11.5, display: "block" }}>
              {voiceErr ? (
                <span style={{ color: "#ff8ab3" }}>{voiceErr}</span>
              ) : failedPeerCount > 0 ? (
                <span style={{ color: "#fbbf24" }}>
                  ⚠️ الشبكة مانعة الاتصال المباشر{hasTurn ? "" : " (جرّب نفس الواي فاي أو ابعت فويس نوت في الشات 🎤)"}
                </span>
              ) : voiceMembers.length > 0 ? (
                voiceMembers
                  .map((m) => {
                    const st = m.userId !== me.id && inVoice ? PEER_STATE_META[peerStates[m.userId]] : null;
                    return `${m.name}${m.muted ? " 🔇" : ""}${st ? ` (${st.label})` : ""}`;
                  })
                  .join(" • ")
              ) : (
                voiceStatus || "انضم للمكالمة واتكلم لايف مع أصحابك — وفيه كمان فويس نوت في الشات!"
              )}
            </span>

            {/* Live Mic Level Meter */}
            {inVoice && (
              <div className="room-mic-meter" title="مستوى المايكروفون المباشر">
                <span className="rmm-lbl">{muted ? "مكتوم" : "المايك"}</span>
                <div className="rmm-track">
                  <div className="rmm-fill" style={{ width: `${micLevel}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {voiceMembers.length > 0 && (
          <div className="room-voice-avs">
            {voiceMembers.slice(0, 6).map((vm) => {
              const speaking = Boolean(speakingMap[vm.userId]);
              const st = vm.userId !== me.id && inVoice ? PEER_STATE_META[peerStates[vm.userId]] : null;
              return (
                <div
                  key={vm.userId}
                  className={"room-voice-av" + (vm.muted ? " muted" : "") + (speaking ? " speaking" : "")}
                  title={`${vm.name}${st ? ` — ${st.label}` : ""}`}
                >
                  <AvatarFrame src={vm.photo} name={vm.name} frameKey={vm.frameStyle} size={34} />
                  <span className="rv-mic">{vm.muted ? "🔇" : "🎙"}</span>
                  {st && <span className="rv-st-dot" style={{ background: st.color }} />}
                </div>
              );
            })}
          </div>
        )}

        <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap" }}>
          {!inVoice ? (
            <button type="button" className="btn p s" onClick={joinVoice}>
              📞 انضم للمكالمة
            </button>
          ) : (
            <>
              <button type="button" className={"btn s " + (muted ? "g" : "c")} onClick={toggleMute}>
                {muted ? "🔇 فتح المايك" : "🎙 كتم"}
              </button>
              <button
                type="button"
                className="btn g s"
                onClick={() => setShowVoiceTools((v) => !v)}
                title="إعدادات الصوت وإعادة الربط"
              >
                🎚️
              </button>
              <button type="button" className="btn s" style={{ background: "#e11d48", color: "#fff" }} onClick={leaveVoice}>
                📵 إنهاء
              </button>
            </>
          )}
        </div>
      </div>

      {/* Autoplay Blocked Banner (Mobile Chrome/Safari unlock button!) */}
      {autoplayBlocked && inVoice && (
        <button type="button" className="room-unlock-audio" onClick={unlockRemoteAudios}>
          🔇 المتصفح كتم صوت المكالمة تلقائيًا — اضغط هنا فورًا لتشغيل صوت أصحابك!
        </button>
      )}

      {/* Voice Tools / Volume / Diagnostics Strip */}
      {inVoice && showVoiceTools && (
        <div className="box room-voice-tools">
          <div className="row" style={{ margin: 0, gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label className="row" style={{ margin: 0, gap: 8, flex: 1, minWidth: 180 }}>
              <span style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>🔊 صوت المكالمة: {Math.round(speakerVol * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={speakerVol}
                onChange={(e) => setSpeakerVol(Number(e.target.value))}
                style={{ flex: 1 }}
              />
            </label>
            <button type="button" className="btn g s" onClick={() => { unlockAudioContext(); playRoomSound("sfx:horn", speakerVol); }}>
              🔔 تجربة السماعة
            </button>
            <button type="button" className="btn c s" onClick={reconnectVoice}>
              🔄 إعادة ربط الصوت
            </button>
          </div>
          {otherVoicePeers.length > 0 && (
            <div className="room-peer-diag">
              {otherVoicePeers.map((p) => {
                const st = PEER_STATE_META[peerStates[p.userId] || "connecting"];
                return (
                  <span key={p.userId} className="tag" style={{ fontSize: 11, borderColor: st.color }}>
                    <span style={{ color: st.color }}>●</span> {p.name}: {st.label}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Ready Check Banner */}
      {readyBanner && (
        <div className="box room-ready-banner">
          <span>🎯 <b>فحص الجاهزية!</b> كل الناس جاهزة نبدأ المشاهدة؟</span>
          <div className="row" style={{ margin: 0, gap: 6 }}>
            <button
              type="button"
              className="btn ok s"
              style={{ background: "#16a34a", color: "#fff" }}
              onClick={() => {
                setReadyBanner(false);
                sendQuickAction("✅ أنا جاهز! يلا نبدأ!");
                sendSound("sfx:hype");
              }}
            >
              ✅ أنا جاهز!
            </button>
            <button
              type="button"
              className="btn g s"
              onClick={() => {
                setReadyBanner(false);
                sendQuickAction("✋ ثانية واحدة مش جاهز لسه");
              }}
            >
              ✋ ثانية واحدة
            </button>
          </div>
        </div>
      )}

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

            {/* 3..2..1..GO Anime Countdown Overlay */}
            {countdown !== null && (
              <div className="room-countdown-ov" aria-live="assertive">
                <span key={String(countdown)} className="room-countdown-num">{countdown}</span>
              </div>
            )}

            {/* SFX Toast Pill */}
            {sfxToast && (
              <div className="room-sfx-toast">
                <span>{sfxToast.icon}</span>
                <b>{sfxToast.label}</b>
                {sfxToast.by && <small>({sfxToast.by})</small>}
              </div>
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

          {/* Reaction, Soundboard & Sync Controls Bar */}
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

            {/* Live Soundboard Strip */}
            <div className="room-sfx-bar">
              <span className="hint" style={{ fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>🔊 مؤثرات صوتية:</span>
              {ROOM_SOUNDS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className="room-sfx-btn"
                  onClick={() => sendSound(s.key)}
                  title={`شغّل ${s.label} للجميع`}
                >
                  <span>{s.icon}</span>
                  <small>{s.label}</small>
                </button>
              ))}
            </div>

            <div className="row" style={{ margin: "8px 0 0", gap: 6, flexWrap: "wrap", justifyContent: "space-between" }}>
              <div className="row" style={{ margin: 0, gap: 6, flexWrap: "wrap" }}>
                {canControl && (
                  <button type="button" className="btn c s" onClick={() => sendCtrlEvent("ctrl:countdown")}>
                    ⏱️ عدّاد 3-2-1
                  </button>
                )}
                <button type="button" className="btn g s" onClick={() => sendCtrlEvent("ctrl:ready")}>
                  🎯 جاهزين؟
                </button>
                {!embedSrc && (
                  <button
                    type="button"
                    className={"btn s " + (syncDrift > 3 ? "p" : "g")}
                    onClick={() => syncVideoToRoom(room, true)}
                    title="مزامنة الفيديو على نفس ثانية الغرفة"
                  >
                    {syncDrift > 3 ? `🔄 مزامنة (فرق ${syncDrift}ث)` : "✓ متزامن"}
                  </button>
                )}
                <button type="button" className="btn g s" onClick={() => sendQuickAction("✋ ثانية واحدة، استنوني!")}>
                  ✋ استنوني
                </button>
                <button type="button" className="btn g s" onClick={() => sendQuickAction("☕ فاصل سريع دقيقتين")}>
                  ☕ فاصل
                </button>
              </div>
              <span className="hint" style={{ fontSize: 11.5 }}>
                {canControl ? `👑 متحكم • ${fmtTime(room.currentTime)}` : `🔒 تحكم المضيف • ${fmtTime(room.currentTime)}`}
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
              {room.pinnedNote?.text && (
                <div className="room-pin-note">
                  <span>📌 <b>{room.pinnedNote.by}:</b> {room.pinnedNote.text}</span>
                </div>
              )}

              <div className="room-chat-list">
                {messages.length === 0 && (
                  <p className="hint" style={{ textAlign: "center", marginTop: 24 }}>
                    ابدأ الكلام أو ابعت رسالة صوتية 🎤 لأصحابك هنا!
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
                        <AvatarFrame
                          src={memberMap.get(m.userId)?.photo || ""}
                          name={m.userName}
                          frameKey={memberMap.get(m.userId)?.frameStyle}
                          size={26}
                        />
                      )}
                      <div className="room-msg-bubble">
                        {m.userId !== me.id && <b className="room-msg-name">{m.userName}</b>}
                        {m.kind === "voice" ? (
                          <div className="room-voice-note">
                            <span style={{ fontSize: 13 }}>🎤</span>
                            <audio controls src={m.text} preload="none" />
                          </div>
                        ) : (
                          <p>{m.text}</p>
                        )}
                        <small>
                          {new Date(m.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                        </small>
                      </div>
                    </div>
                  )
                )}
                <div ref={chatEndRef} />
              </div>

              {recErr && <small style={{ color: "#ff8ab3", fontSize: 11 }}>{recErr}</small>}

              <form className="room-chat-form" onSubmit={sendChat}>
                <button
                  type="button"
                  className={"btn s room-rec-btn" + (recording ? " rec" : " g")}
                  onClick={recording ? stopVoiceNote : startVoiceNote}
                  title={recording ? "اضغط لإرسال الرسالة الصوتية" : "سجّل رسالة صوتية (حتى 9 ثوانٍ)"}
                >
                  {recording ? `⏹ ${recSec}ث` : "🎤"}
                </button>
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={recording ? "جاري التسجيل... اضغط ⏹ للإرسال" : "اكتب رسالة للغرفة..."}
                  maxLength={400}
                  disabled={recording}
                />
                <button className="btn p s" disabled={sendingMsg || !chatText.trim() || recording}>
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
                <div className="row" style={{ margin: 0, gap: 6 }}>
                  <button type="button" className="btn g s" style={{ flex: 1 }} onClick={copyLink}>
                    {copiedLink ? "✓ تم النسخ" : "🔗 نسخ رابط الدعوة"}
                  </button>
                  {(me.isHost || me.isAdmin) && (
                    <button type="button" className="btn c s" disabled={nudgeBusy} onClick={nudgeOffline} title="تذكير المدعوين غير المتصلين">
                      {nudgeBusy ? "..." : "🔔 نادِ عليهم"}
                    </button>
                  )}
                </div>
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
              <form className="room-ctrl-block" onSubmit={savePinNote}>
                <b style={{ fontSize: 13, display: "block", marginBottom: 4 }}>📌 رسالة مثبتة فوق الشات</b>
                <input
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value)}
                  placeholder="مثال: استنوا الساعة 10 هنبدأ!"
                  maxLength={220}
                />
                <div className="row" style={{ margin: "4px 0 0", gap: 6 }}>
                  <button className="btn c s" style={{ flex: 1 }} disabled={pinBusy}>تثبيت</button>
                  {room.pinnedNote && (
                    <button
                      type="button"
                      className="btn g s"
                      disabled={pinBusy}
                      onClick={() => {
                        setPinDraft("");
                        fetch(`/api/rooms/${room.id}/chat`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ type: "pin", text: "" }),
                        }).then(() => setRoom((p) => ({ ...p, pinnedNote: null })));
                      }}
                    >
                      إزالة
                    </button>
                  )}
                </div>
              </form>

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
                style={{ width: "100%", background: room.closed ? "#065f46" : "#3b2305", color: "#fff", border: "1px solid #f59e0b" }}
                onClick={toggleRoomClosed}
              >
                {room.closed ? "🔓 إعادة فتح الغرفة" : "🌙 إغلاق الغرفة (إنهاء السهرة)"}
              </button>

              <button
                type="button"
                className="btn s"
                style={{ width: "100%", background: "#7f1d1d", color: "#fff", border: "1px solid #ef4444" }}
                onClick={deleteRoom}
              >
                🗑️ حذف الغرفة نهائيًا
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
