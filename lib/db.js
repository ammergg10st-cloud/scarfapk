import { PrismaClient } from "@prisma/client";
import { fixDbUrl } from "./pure.mjs";
const g = globalThis;
// نفس متغير DATABASE_URL بدون أي تغيير في Vercel؛ نضيف فقط معاملات Neon/PgBouncer اللازمة
export const db = g.prisma || new PrismaClient({ datasources: { db: { url: fixDbUrl(process.env.DATABASE_URL) } } });
if (process.env.NODE_ENV !== "production") g.prisma = db;
