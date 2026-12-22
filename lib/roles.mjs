// Role-based access control (zero dependencies so it can be unit-tested directly)

export const ROLES = {
  ADMIN: "ADMIN",
  MINI_ADMIN: "MINI_ADMIN",
  VIDEO_UPLOADER: "VIDEO_UPLOADER",
  MANGA_UPLOADER: "MANGA_UPLOADER",
  USER: "USER",
};

export const STAFF_ROLES = [
  ROLES.ADMIN,
  ROLES.MINI_ADMIN,
  ROLES.VIDEO_UPLOADER,
  ROLES.MANGA_UPLOADER,
];

// Roles a Super Admin can assign to other accounts (ADMIN is locked to ADMIN_EMAIL only)
export const ASSIGNABLE_ROLES = [
  ROLES.USER,
  ROLES.VIDEO_UPLOADER,
  ROLES.MANGA_UPLOADER,
  ROLES.MINI_ADMIN,
];

export const ROLE_LABELS = {
  ADMIN: "أدمن رئيسي",
  MINI_ADMIN: "أدمن مساعد",
  VIDEO_UPLOADER: "رافع حلقات",
  MANGA_UPLOADER: "رافع مانجا",
  USER: "عضو",
};

const PERMS = {
  ADMIN: ["*"],
  MINI_ADMIN: [
    "panel:access",
    "anime:read_hidden",
    "anime:create",
    "anime:edit",
    "episodes:upload",
    "episodes:edit",
    "manga:manage",
    "music:manage",
    "news:manage",
    "comments:moderate",
    "users:view",
    "users:ban",
    "upload:media",
  ],
  VIDEO_UPLOADER: [
    "panel:access",
    "anime:read_hidden",
    "anime:create",
    "episodes:upload",
    "episodes:edit",
    "upload:media",
  ],
  MANGA_UPLOADER: [
    "panel:access",
    "manga:manage",
    "upload:media",
  ],
  USER: [],
};

// Parses comma-separated ADMIN_EMAIL (e.g. "mhanedeman@gmail.com" or "a@x.com,b@x.com")
export function getAdminEmails(envValue = process.env.ADMIN_EMAIL || "") {
  return String(envValue)
    .split(/[,\s;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedAdminEmail(email, envValue = process.env.ADMIN_EMAIL || "") {
  const list = getAdminEmails(envValue);
  if (!list.length || !email) return false;
  return list.includes(String(email).trim().toLowerCase());
}

// Effective role: only emails listed in ADMIN_EMAIL may hold ADMIN when ADMIN_EMAIL is configured
export function effectiveRole(user, envValue = process.env.ADMIN_EMAIL || "") {
  if (!user) return ROLES.USER;
  const raw = user.role || ROLES.USER;
  if (raw === ROLES.ADMIN) {
    const allowed = getAdminEmails(envValue);
    if (allowed.length > 0 && !allowed.includes(String(user.email || "").trim().toLowerCase())) {
      return ROLES.USER;
    }
    return ROLES.ADMIN;
  }
  return Object.prototype.hasOwnProperty.call(PERMS, raw) ? raw : ROLES.USER;
}

export function can(user, perm, envValue = process.env.ADMIN_EMAIL || "") {
  const role = effectiveRole(user, envValue);
  if (role === ROLES.ADMIN) return true;
  return (PERMS[role] || []).includes(perm);
}

export function permissionsFor(user, envValue = process.env.ADMIN_EMAIL || "") {
  const role = effectiveRole(user, envValue);
  return {
    role,
    label: ROLE_LABELS[role] || ROLE_LABELS.USER,
    isAdmin: role === ROLES.ADMIN,
    canPanel: can(user, "panel:access", envValue),
    perms: role === ROLES.ADMIN ? ["*"] : PERMS[role] || [],
  };
}
