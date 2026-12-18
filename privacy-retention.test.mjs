import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { catalog } from "./catalog.mjs";
import { purgeExpired } from "./privacy-retention.mjs";
test("retention preview does not delete; apply removes only expired packs", () => {
 const dir = mkdtempSync(join(tmpdir(),"mi-privacy-"));
 try {
  const [[a,ad],[b,bd]] = catalog.filter(([id])=>/^[a-z]+\.[a-z]+$/.test(id));
  const first=join(dir,a+".json"), second=join(dir,b+".json");
  writeFileSync(first,JSON.stringify({task:a,department:ad,expires:100}));
  writeFileSync(second,JSON.stringify({task:b,department:bd,expires:300}));
  assert.deepEqual(purgeExpired(dir,{now:200}),[a]);
  assert.ok(existsSync(first));
  assert.deepEqual(purgeExpired(dir,{now:200,apply:true}),[a]);
  assert.ok(!existsSync(first));
  assert.ok(existsSync(second));
 } finally { rmSync(dir,{recursive:true,force:true}); }
});
