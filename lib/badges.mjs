// Auto-earned achievement badges derived from real DB stats (zero extra DB table needed)

export function computeBadges({
  isAdmin = false,
  isStaff = false,
  tier = 0,
  worksCount = 0,
  likesCount = 0,
  commentsCount = 0,
  favsCount = 0,
  ownedPaidCount = 0,
  hasUniqueOne = false,
  createdAt = null,
} = {}) {
  const badges = [];

  if (isAdmin) {
    badges.push({ key: "founder", icon: "👑", label: "المؤسّس", desc: "الأدمن الرئيسي لاستوديو Scarf", color: "#ffc83d" });
  } else if (isStaff) {
    badges.push({ key: "staff", icon: "🎙️", label: "طاقم Scarf", desc: "أحد أعضاء فريق الإدارة والنشر", color: "#00e5ff" });
  }

  if (tier >= 4) {
    badges.push({ key: "vip", icon: "💎", label: "VIP سنوي", desc: "مشترك في الباقة السنوية الماسية", color: "#38bdf8" });
  } else if (tier >= 1) {
    badges.push({ key: "prem", icon: "⭐", label: "Premium", desc: "داعم مشترك في Scarf Premium", color: "#facc15" });
  }

  if (hasUniqueOne) {
    badges.push({ key: "one_of_one", icon: "⛓️", label: "مالك 1/1", desc: "يمتلك عنصرًا حصريًا وحيدًا من نوعه (1/1)!", color: "#ec4899" });
  }

  if (ownedPaidCount >= 3) {
    badges.push({ key: "collector", icon: "🎭", label: "جامع الإطارات", desc: "يمتلك 3 إطارات حصرية أو أكثر", color: "#a855f7" });
  }

  if (worksCount >= 10) {
    badges.push({ key: "legend", icon: "🏅", label: "أسطورة الإبداع", desc: "نشر 10 أعمال إبداعية أو أكثر", color: "#fb923c" });
  } else if (worksCount >= 3) {
    badges.push({ key: "artist", icon: "🔥", label: "فنان Scarf", desc: "نشر 3 أعمال إبداعية أو أكثر", color: "#ff2e93" });
  } else if (worksCount >= 1) {
    badges.push({ key: "creator", icon: "🎨", label: "مبدع صاعد", desc: "نشر أول عمل إبداعي له", color: "#f472b6" });
  }

  if (likesCount >= 10) {
    badges.push({ key: "loved", icon: "❤️", label: "محبوب الجماهير", desc: "حصد 10 إعجابات أو أكثر على أعماله", color: "#ef4444" });
  }

  if (commentsCount >= 20) {
    badges.push({ key: "voice", icon: "🗨️", label: "متفاعل أسطوري", desc: "شارك بأكثر من 20 تعليقًا", color: "#22d3ee" });
  } else if (commentsCount >= 5) {
    badges.push({ key: "chat", icon: "💬", label: "صوت المجتمع", desc: "شارك بـ 5 تعليقات أو أكثر", color: "#4ade80" });
  }

  if (favsCount >= 5) {
    badges.push({ key: "otaku", icon: "♥", label: "عاشق الأنمي", desc: "أضاف 5 أنميات أو أكثر لمفضلته", color: "#fb7185" });
  }

  if (createdAt) {
    const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400e3);
    if (days >= 30) {
      badges.push({ key: "veteran", icon: "🌙", label: "عضو مخضرم", desc: "جزء من عائلة Scarf منذ أكثر من شهر", color: "#c4b5fd" });
    }
  }

  if (!badges.length) {
    badges.push({ key: "newbie", icon: "✨", label: "عضو جديد", desc: "مرحبًا بك في عالم Scarf!", color: "#94a3b8" });
  }

  return badges;
}
