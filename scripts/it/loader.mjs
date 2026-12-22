// يحلّ مسارات "@/..." والاستيراد بدون امتداد، ويستبدل db و auth بنسخ وهمية للاختبار فقط
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fake = { "lib/db": "scripts/it/fake-db.mjs", "lib/auth": "scripts/it/fake-auth.mjs" };
const tryExt = (p) => [p, p + ".js", p + ".mjs", path.join(p, "index.js")].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
export async function resolve(spec, ctx, next) {
  let abs = null;
  if (spec.startsWith("@/")) abs = path.join(root, spec.slice(2));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) abs = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec);
  if (abs) {
    const rel = path.relative(root, abs).replace(/\\/g, "/").replace(/\.(m?js)$/, "");
    if (fake[rel]) return { url: pathToFileURL(path.join(root, fake[rel])).href, shortCircuit: true };
    const f = tryExt(abs);
    if (f) return { url: pathToFileURL(f).href, shortCircuit: true };
  }
  return next(spec, ctx);
}
