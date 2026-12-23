import { db } from "@/lib/db";
import { guard } from "@/lib/auth";
import { isPushConfigured, sendPushToOne } from "@/lib/push";

export const POST = guard(async (req) => {
  if (!isPushConfigured()) {
    return Response.json({ error: "إشعارات الهاتف الخارجية غير مفعّلة بعد (أضف مفاتيح VAPID في Vercel)." }, { status: 503 });
  }
  const body = await req.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
  if (!endpoint) return Response.json({ error: "اشترك أولًا في الإشعارات" }, { status: 400 });

  const sub = await db.pushSubscription.findUnique({ where: { endpoint } });
  if (!sub) return Response.json({ error: "لم يُعثر على اشتراك هذا الجهاز، اضغط إعادة التفعيل" }, { status: 404 });

  const res = await sendPushToOne(sub, {
    title: "🔔 إشعار تجريبي من Scarf",
    body: "تمام! كده الإشعارات هتوصلك برا التطبيق زي واتساب أول ما ينزل جديد 🎉",
    url: "/",
    kind: "info",
    tag: "scarf-test",
  });
  if (!res.ok) {
    return Response.json({ error: "تعذر إرسال الإشعار التجريبي، أعد تفعيل الإشعارات" }, { status: 502 });
  }
  return Response.json({ ok: true });
});
