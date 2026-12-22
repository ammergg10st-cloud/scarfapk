import { db } from "./db";
import * as cf from "./stream.mjs";
const env = () => process.env;
export const createUpload = (o) => cf.createTusUpload(env(), fetch, o);
export const removeVideo = (uid) => cf.deleteVideo(env(), fetch, uid);
// يقرأ حالة الفيديو من Cloudflare ويحدّث الحلقة في Neon
export async function syncEpisode(ep) {
  if (!ep.streamUid) return ep;
  const data = cf.mapVideoStatus(await cf.getVideo(env(), fetch, ep.streamUid));
  return db.episode.update({ where: { id: ep.id }, data });
}
export const publicEp = ({ uploadUrl, ...rest }) => rest; // لا نكشف رابط الرفع في أي رد عام
