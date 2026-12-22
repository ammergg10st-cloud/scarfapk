// قاعدة بيانات وهمية في الذاكرة تحاكي جدول Episode (للاختبار فقط)
const rows = new Map(); let seq = 0;
const defaults = { title: "", description: "", videoUrl: "", hqUrl: "", streamUid: "", uploadStatus: "ready", uploadError: "", uploadUrl: "", thumbnailUrl: "", hlsUrl: "", duration: null };
export const db = { _rows: rows, episode: {
  findUnique: async ({ where }) => rows.get(where.id) || null,
  findFirst: async ({ where }) => [...rows.values()].find((r) => Object.entries(where).every(([k, v]) => r[k] === v)) || null,
  create: async ({ data }) => { const r = { ...defaults, ...data, id: "ep" + ++seq, createdAt: new Date() }; rows.set(r.id, r); return { ...r }; },
  update: async ({ where, data }) => { const r = rows.get(where.id); if (!r) throw new Error("not found"); Object.assign(r, data); return { ...r }; },
  delete: async ({ where }) => { rows.delete(where.id); return {}; },
} };
