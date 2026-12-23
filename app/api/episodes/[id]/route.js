import { db } from "@/lib/db";
import { needAdmin, needPerm, guard } from "@/lib/auth";
import { removeVideo, publicEp } from "@/lib/stream";
import { markNotificationsRemoved } from "@/lib/notify";
export const PATCH = guard(async (req, { params }) => {
  await needPerm("episodes:edit");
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
  return Response.json(publicEp(await db.episode.update({ where: { id: params.id }, data: d })));
});
export const DELETE = guard(async (_r, { params }) => {
  await needAdmin();
  const e = await db.episode.findUnique({ where: { id: params.id } });
  if (!e) return Response.json({ ok: true });
  let videoDeleted = true;
  if (e.streamUid) { try { videoDeleted = await removeVideo(e.streamUid); } catch { videoDeleted = false; } }
  if (!videoDeleted) return Response.json({ error: "تعذر حذف الفيديو من Cloudflare، لم تُحذف الحلقة. حاول مرة أخرى." }, { status: 502 });
  await db.episode.delete({ where: { id: params.id } });
  await markNotificationsRemoved([`/watch/${params.id}`]);
  return Response.json({ ok: true });
});
