import { needUser, guard } from "@/lib/auth";
import { DEFAULT_ICE_SERVERS } from "@/lib/rooms.mjs";

export const dynamic = "force-dynamic";

// Returns WebRTC ICE servers (public STUNs + optional env-configured TURN relay for strict 4G/5G NATs)
export const GET = guard(async () => {
  await needUser();
  const iceServers = [...DEFAULT_ICE_SERVERS];

  const turnUrl = (process.env.TURN_URL || process.env.NEXT_PUBLIC_TURN_URL || "").trim();
  const turnUser = (process.env.TURN_USERNAME || process.env.NEXT_PUBLIC_TURN_USERNAME || "").trim();
  const turnCred = (process.env.TURN_CREDENTIAL || process.env.NEXT_PUBLIC_TURN_CREDENTIAL || "").trim();

  if (turnUrl) {
    const urls = turnUrl.split(",").map((s) => s.trim()).filter(Boolean);
    if (urls.length > 0) {
      const entry = { urls };
      if (turnUser) entry.username = turnUser;
      if (turnCred) entry.credential = turnCred;
      iceServers.push(entry);
    }
  }

  return Response.json(
    { iceServers, hasTurn: Boolean(turnUrl) },
    { headers: { "Cache-Control": "no-store" } }
  );
});
