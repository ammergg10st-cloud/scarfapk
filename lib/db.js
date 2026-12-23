import { PrismaClient } from "@prisma/client";
import { fixDbUrl, pickDbUrl } from "./pure.mjs";
const g = globalThis;
// يختار رابط PostgreSQL الصحيح تلقائيًا (يدعم SCARFF1_DATABASE_URL من Neon وDATABASE_URL) ويضيف معاملات PgBouncer
export const db = g.prisma || new PrismaClient({ datasources: { db: { url: fixDbUrl(pickDbUrl(process.env)) } } });
if (process.env.NODE_ENV !== "production") g.prisma = db;
