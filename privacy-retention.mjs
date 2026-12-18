import { lstatSync, readFileSync, unlinkSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { catalog } from "./catalog.mjs";

// Offline maintenance only: stop gateway and publishers first.
// The operator must verify legal holds and backup retention before deletion.
export function purgeExpired(dir, { apply = false, now = Date.now() } = {}) {
  if (!isAbsolute(dir) || !lstatSync(dir).isDirectory()) throw Error("Invalid library directory");
  const expired = [];
  for (const [id, department] of catalog) {
    if (!/^[a-z]+\.[a-z]+$/.test(id)) continue;
    const path = join(dir, id + ".json");
    let stat;
    try { stat = lstatSync(path); } catch (e) { if (e.code === "ENOENT") continue; throw e; }
    if (!stat.isFile() || stat.size > 2000000) throw Error("Invalid library file");
    const pack = JSON.parse(readFileSync(path, "utf8"));
    if (pack.task !== id || pack.department !== department || !Number.isSafeInteger(pack.expires)) throw Error("Invalid library metadata");
    if (pack.expires <= now) expired.push({ id, path });
  }
  if (apply) for (const {path} of expired) unlinkSync(path);
  return expired.map(({id}) => id);
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.length > 2 || (args.length === 2 && args[1] !== "--apply")) throw Error("Usage: node privacy-retention.mjs ABSOLUTE_DIR [--apply]");
  console.log(JSON.stringify({ expired: purgeExpired(args[0] || "", {apply: args[1] === "--apply"}), applied: args[1] === "--apply" }));
}
