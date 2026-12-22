export const needAdmin = async () => ({ id: "admin", role: "ADMIN" });
export const getUser = async () => ({ id: "admin", role: "ADMIN" });
export const isAdmin = (u) => !!u && u.role === "ADMIN";
export const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { return e instanceof Response ? e : Response.json({ error: "server" }, { status: 500 }); } };
