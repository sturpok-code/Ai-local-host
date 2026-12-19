import assert from "node:assert/strict";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync, unzipSync } from "fflate";

function source(path) {
  assert.ok(lstatSync(path).isFile(), path);
  return readFileSync(path);
}

function sharedFiles(files, manifests) {
  const common = Object.fromEntries(files.map((path) => [path, source(path)]));
  common["SETUP.md"] = source("README.md");
  for (const [path, keys] of Object.entries(manifests)) {
    const pkg = JSON.parse(source(path));
    const scripts = {};
    for (const key of keys) {
      assert.ok(pkg.scripts[key], key);
      scripts[key] = pkg.scripts[key];
    }
    common[path] = strToU8(JSON.stringify({ ...pkg, scripts }, null, 2));
  }
  return common;
}

function archive(common, row, instructions) {
  const [id] = row;
  const formats = row[6] ? { [id]: row.slice(6) } : {};
  return zipSync(
    {
      ...common,
      "catalog.mjs": strToU8(
        `export const catalog = ${JSON.stringify([row])};\n` +
          "export const findTask = id => catalog.find(row => row[0] === id);\n",
      ),
      "infrastructure-catalog.mjs": strToU8(
        `export const infraFormats = ${JSON.stringify(formats)};\n`,
      ),
      "README.md": strToU8(instructions(row)),
    },
    { mtime: new Date(2000, 0, 1) },
  );
}

async function checkArchive(bytes, row, other, verify) {
  // Use a distinct module URL per tool so Node cannot reuse another catalogue.
  const dir = mkdtempSync(".tool-check-");
  try {
    for (const [path, data] of Object.entries(unzipSync(bytes))) {
      const file = join(dir, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, data);
    }
    const base = pathToFileURL(dir).href + "/";
    const { tasks } = await import(base + "policy.mjs");
    assert.deepEqual([...tasks.keys()], [row[0]]);
    await verify(base, row, other);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function buildTools(
  { catalog, edition, files, manifests, instructions, verify },
  selected,
  output = "tool-packages",
) {
  const rows = catalog.filter(
    ([id]) => selected === undefined || id === selected,
  );
  assert.ok(
    rows.length && (selected === undefined || rows.length === 1),
    "Unknown tool",
  );
  if (existsSync(output)) {
    assert.ok(
      lstatSync(output).isDirectory() && !readdirSync(output).length,
      "Choose an empty output directory to avoid mixing tool versions",
    );
  }
  const common = sharedFiles(files, manifests);
  const index = [
    `# ${edition} tools`,
    "",
    "| English | Latviski | MI_TASKS |",
    "|---|---|---|",
  ];
  const stage = mkdtempSync(output + ".stage-");
  try {
    for (const row of rows) {
      const [id, role, en, lv] = row;
      const name =
        en.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + edition + ".zip";
      assert.ok(en && lv && en !== role, id);
      const bytes = archive(common, row, instructions);
      const other = catalog.find(([key]) => key !== id)[0];
      await checkArchive(bytes, row, other, verify);
      writeFileSync(join(stage, name), bytes, { flag: "wx" });
      index.push(`| [${en}](${name}) | ${lv} | ${id} |`);
    }
    writeFileSync(join(stage, "INDEX.md"), index.join("\n") + "\n");
    // Only remove an empty directory. Never delete or merge an earlier release.
    if (existsSync(output)) rmdirSync(output);
    renameSync(stage, output);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  return rows.length;
}
