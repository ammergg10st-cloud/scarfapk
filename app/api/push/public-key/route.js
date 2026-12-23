import { isPushConfigured } from "@/lib/push-utils.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isPushConfigured();
  return Response.json({
    configured,
    publicKey: configured ? String(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY).trim() : "",
  });
}
