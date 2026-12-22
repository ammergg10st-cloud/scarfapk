export const needAdmin = async () => ({ id: "admin", role: "ADMIN", email: "admin@scarf.local" });
export const needPerm = async () => ({ id: "admin", role: "ADMIN", email: "admin@scarf.local" });
export const getUser = async () => ({ id: "admin", role: "ADMIN", email: "admin@scarf.local" });
export const isAdmin = (u) => !!u && u.role === "ADMIN";
export const isStaff = (u) => !!u && ["ADMIN", "MINI_ADMIN", "VIDEO_UPLOADER", "MANGA_UPLOADER"].includes(u.role);
export const can = (u) => !!u && u.role === "ADMIN";
export const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { return e instanceof Response ? e : Response.json({ error: "server" }, { status: 500 }); } };
