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

const KEYS = ["SCARFF1_DATABASE_URL_UNPOOLED", "SCARFF1_POSTGRES_URL_NON_POOLING", "DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "POSTGRES_URL", "SCARFF1_DATABASE_URL", "DATABASE_URL"];
const pickedKey = KEYS.find((k) => typeof process.env[k] === "string" && /^postgres(ql)?:\/\//i.test(process.env[k].trim()));
console.log(`[ensure-db] Syncing Prisma schema to PostgreSQL (using ${pickedKey || "fallback"})...`);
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
