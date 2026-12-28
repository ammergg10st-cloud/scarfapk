import { execSync } from "node:child_process";
import { pickMigrationUrl, pickDbUrl } from "../lib/pure.mjs";

if (!process.env.VERCEL) {
  console.log("[ensure-db] Skipping automatic db push outside Vercel.");
  process.exit(0);
}

const unpooled = pickMigrationUrl(process.env);
const pooled = pickDbUrl(process.env);

const candidates = [];
if (unpooled) candidates.push({ label: "unpooled", url: unpooled });
if (pooled && pooled !== unpooled) candidates.push({ label: "pooled", url: pooled });

if (candidates.length === 0) {
  console.log("[ensure-db] No PostgreSQL URL found; skipping db push.");
  process.exit(0);
}

function tryPush(url) {
  execSync("npx prisma db push --skip-generate", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: url },
    encoding: "utf8",
  });
}

let synced = false;
let lastErr = "";

for (const cand of candidates) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    console.log(`[ensure-db] Syncing Prisma schema (${cand.label}, attempt ${attempt}/2)...`);
    try {
      tryPush(cand.url);
      console.log(`[ensure-db] Schema sync complete (${cand.label}).`);
      synced = true;
      break;
    } catch (err) {
      const out = `${err?.stdout || ""}\n${err?.stderr || ""}\n${err?.message || ""}`;
      lastErr = out;
      if (out.trim()) console.error(out.trim());
      const isUnreachable = /P1001|P1002|P1017|Can't reach database server|ECONNREFUSED|ENOTFOUND|ETIMEDOUT/i.test(out);
      if (isUnreachable && attempt === 1) {
        console.log("[ensure-db] Database unreachable — waiting 3s and retrying (Neon wake-up)...");
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      break;
    }
  }
  if (synced) break;
}

if (!synced) {
  const isUnreachable = /P1001|P1002|P1017|Can't reach database server|ECONNREFUSED|ENOTFOUND|ETIMEDOUT/i.test(lastErr);
  if (isUnreachable) {
    console.warn(
      "[ensure-db] WARNING: PostgreSQL server is currently unreachable (P1001). Continuing build so the app can deploy with a friendly maintenance screen. Check Neon Console (quota / suspended / credentials) and redeploy once it is back online."
    );
    process.exit(0);
  }
  console.error("[ensure-db] Schema sync failed with non-connectivity error.");
  process.exit(1);
}
