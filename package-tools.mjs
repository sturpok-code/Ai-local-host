import assert from "node:assert/strict";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  lstatSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync, unzipSync } from "fflate";
import { catalog } from "./catalog.mjs";

// Explicit source allowlist. Never archive a working directory, config, logs or build output.
const files = `package-lock.json calculations.mjs infrastructure.mjs policy.mjs
privacy-policy.mjs review.mjs prompts.mjs examples.mjs
access.mjs configuration.mjs evidence.mjs knowledge.mjs reports.js worker.mjs
gateway/Estimates.cs gateway/Fleet.cs gateway/Gateway.csproj gateway/Program.cs gateway/Tickets.cs
gateway/wwwroot/admin.css gateway/wwwroot/admin.html gateway/wwwroot/admin.js
gateway/wwwroot/app.js gateway/wwwroot/index.html gateway/wwwroot/office.js
gateway/wwwroot/pilot.js gateway/wwwroot/plan.js gateway/wwwroot/style.css`.split(
  /\s+/,
);
const common = {};
for (const path of [...files, "README.md"]) {
  assert.ok(lstatSync(path).isFile(), path);
  common[path === "README.md" ? "SETUP.md" : path] = readFileSync(path);
}
function manifest(path, scripts) {
  const pkg = JSON.parse(readFileSync(path, "utf8"));
  pkg.scripts = Object.fromEntries(
    scripts.map((key) => [key, pkg.scripts[key]]),
  );
  common[path] = strToU8(JSON.stringify(pkg, null, 2));
}
manifest("package.json", []);

async function verify(bytes, dir, [id, role, , , labels, sample]) {
  const extracted = unzipSync(bytes);
  for (const [path, data] of Object.entries(extracted)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), data);
  }
  const base = pathToFileURL(dir).href + "/";
  const { tasks } = await import(base + "policy.mjs");
  assert.deepEqual([...tasks.keys()], [id]);
  const other = catalog.find((row) => row[0] !== id)[0];
  const { handle } = await import(base + "worker.mjs");
  const env = { MI_MODEL: "fixture", MI_GUARD: "guard", MI_AI_ENABLED: "true" };
  const roles = [role, "AI"];
  const call = (request, grants = roles, settings = env) =>
    handle({ roles: grants, request }, settings);
  const list = { action: "list" };
  assert.deepEqual(
    (await call(list)).tasks.map((x) => x.id),
    [id],
  );
  assert.equal((await call(list, [])).status, 403);
  assert.equal(
    (await call(list, roles, { ...env, MI_TASKS: other })).status,
    403,
  );
  assert.equal(
    (await call({ action: "review", task: other, source: "Example" })).status,
    403,
  );
  if (labels) assert.equal((await call(list, [role])).status, 403);
  else
    assert.equal(
      (await call({ action: "review", task: id, source: sample })).status,
      200,
    );
}

const selected = process.argv[2];
const rows = catalog.filter(
  ([id]) => selected === undefined || id === selected,
);
assert.ok(
  rows.length && (selected === undefined || rows.length === 1),
  "Unknown tool",
);
const names = new Set();
const index = [
  "# windows tools",
  "",
  "| English | Latviski | MI_TASKS |",
  "|---|---|---|",
];
const tmp = mkdtempSync(".tool-check-");
try {
  for (const row of rows) {
    const [id, role, en, lv, labels] = row;
    const name = en.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-windows.zip";
    assert.ok(en && lv && en !== role && !names.has(name), id);
    names.add(name);
    const archive = zipSync(
      {
        ...common,
        "catalog.mjs": strToU8(
          "export const catalog = " +
            JSON.stringify([row]) +
            ";\nexport const findTask = id => catalog.find(row => row[0] === id);\n",
        ),
        "infrastructure-catalog.mjs": strToU8(
          "export const infraFormats = " +
            JSON.stringify(row[6] ? { [id]: row.slice(6) } : {}) +
            ";\n",
        ),
        "README.md": strToU8(`# ${en} / ${lv}

Single-tool source package for a fictional-data pilot. No other tool install is required.
Set MI_TASKS=${id} in the service environment before starting. Use dedicated storage.
Only this tool is registered. Shared libraries remain included. SETUP.md describes the full suite;
ignore other workflows and full-repository test commands.

Install with Node 24 using npm ci --ignore-scripts. On Windows with the .NET 10 SDK, run
dotnet publish gateway/Gateway.csproj -c Release -o ../site
Keep this worker directory outside the published site. Follow the Windows pilot section of SETUP.md.
Use a dedicated HTTPS IIS site with Windows Authentication, anonymous access disabled and MI_ROOT pointing to this folder.
Map MI_SID_${role} to an approved Windows group. ${labels ? "Also configure MI_SID_AI, MI_MODEL, MI_GUARD and MI_AI_ENABLED=true." : "Leave AI disabled."}
Never expose the worker directly.

Verify an authorised request and a denied request before use. No production certification.
`),
      },
      { mtime: new Date(2000, 0, 1) },
    );
    await verify(archive, join(tmp, id), row);
    writeFileSync(join(tmp, name), archive);
    index.push(`| [${en}](${name}) | ${lv} | ${id} |`);
  }
  mkdirSync("tool-packages", { recursive: true });
  for (const name of names)
    writeFileSync(join("tool-packages", name), readFileSync(join(tmp, name)));
  writeFileSync("tool-packages/INDEX.md", index.join("\n") + "\n");
  console.log("Verified single-tool archives:", names.size);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
