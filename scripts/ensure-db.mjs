import { execSync } from "node:child_process";
import { pickMigrationUrl } from "../lib/pure.mjs";

if (!process.env.VERCEL) {
  console.log("[ensure-db] Skipping automatic db push outside Vercel.");
  process.exit(0);
}

const url = pickMigrationUrl(process.env);
if (!url) {
  console.log("[ensure-db] No PostgreSQL URL found; skipping db push.");
  process.exit(0);
}

console.log("[ensure-db] Syncing Prisma schema to PostgreSQL...");
try {
  execSync("npx prisma db push --skip-generate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });
  console.log("[ensure-db] Schema sync complete.");
} catch (err) {
  console.error("[ensure-db] Schema sync failed:", err?.message || "unknown error");
  process.exit(1);
}
