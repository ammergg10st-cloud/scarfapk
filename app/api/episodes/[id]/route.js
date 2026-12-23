import { db } from "@/lib/db";
import { needAdmin, needPerm, guard } from "@/lib/auth";
import { removeVideo, publicEp } from "@/lib/stream";
import { markNotificationsRemoved } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
export const PATCH = guard(async (req, { params }) => {
  const me = await needPerm("episodes:edit");
  const b = await req.json(), d = {};
  if ("title" in b) d.title = String(b.title).slice(0, 120);
  if ("description" in b) d.description = String(b.description).slice(0, 1000);
  if (+b.season > 0) d.season = +b.season;
  if (+b.num > 0) d.num = +b.num;
  if (b.publishAt) d.publishAt = new Date(b.publishAt);
  if ("hidden" in b) d.hidden = !!b.hidden;
  if ("videoUrl" in b) {
    const v = String(b.videoUrl || "").trim();
    if (v && !/^https?:\/\//i.test(v)) return Response.json({ error: "رابط الفيديو يجب أن يبدأ بـ https:// أو http://" }, { status: 400 });
    d.videoUrl = v;
    if (v) { d.uploadStatus = "ready"; d.uploadError = ""; }
  }
  if ("hqUrl" in b) {
    const h = String(b.hqUrl || "").trim();
    d.hqUrl = /^https?:\/\//i.test(h) ? h : "";
  }
  if (["failed", "uploading"].includes(b.uploadStatus)) { d.uploadStatus = b.uploadStatus; d.uploadError = String(b.uploadError || "").slice(0, 200); }
  const updated = await db.episode.update({ where: { id: params.id }, data: d });
  await logActivity({ user: me, action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update", entityType: "episode", entityId: updated.id, title: `م${updated.season} ح${updated.num} ${updated.title || ""}`.trim() });
  return Response.json(publicEp(updated));
});
export const DELETE = guard(async (_r, { params }) => {
  const me = await needAdmin();
  const e = await db.episode.findUnique({ where: { id: params.id } });
  if (!e) return Response.json({ ok: true });
  let videoDeleted = true;
  if (e.streamUid) { try { videoDeleted = await removeVideo(e.streamUid); } catch { videoDeleted = false; } }
  if (!videoDeleted) return Response.json({ error: "تعذر حذف الفيديو من Cloudflare، لم تُحذف الحلقة. حاول مرة أخرى." }, { status: 502 });
  await db.episode.delete({ where: { id: params.id } });
  await markNotificationsRemoved([`/watch/${params.id}`]);
  await logActivity({ user: me, action: "delete", entityType: "episode", entityId: params.id, title: `م${e.season} ح${e.num} ${e.title || ""}`.trim() });
  return Response.json({ ok: true });
});
