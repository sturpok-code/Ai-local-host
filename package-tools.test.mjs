import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildTools } from "./packaging/build.mjs";

const fixture = {
  catalog: [
    ["test.one", "Test", "First tool", "Pirmais rīks"],
    ["test.two", "Test", "Second tool", "Otrais rīks"],
  ],
  edition: "fixture",
  files: ["policy.mjs"],
  manifests: {},
  instructions: () => "Fictional pilot",
  verify: () => {},
};

function workspace(t) {
  // Each test file runs in its own Node process.
  const original = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), "fixture-"));
  process.chdir(dir);
  t.after(() => {
    process.chdir(original);
    rmSync(dir, { recursive: true, force: true });
  });
  writeFileSync("README.md", "Fixture");
  writeFileSync(
    "policy.mjs",
    'import {catalog} from "./catalog.mjs"; export const tasks = new Map(catalog);',
  );
}

test("one selected tool publishes alone and a later run cannot mix versions", async (t) => {
  workspace(t);
  await buildTools(fixture, "test.one");
  const before = readFileSync("tool-packages/INDEX.md", "utf8");
  assert.match(before, /Pirmais rīks/);
  assert.deepEqual(readdirSync("tool-packages").sort(), [
    "INDEX.md",
    "first-tool-fixture.zip",
  ]);
  await assert.rejects(buildTools(fixture, "test.two"), /empty output/);
  assert.equal(readFileSync("tool-packages/INDEX.md", "utf8"), before);
});

test("failed verification leaves no partial output or extracted tools", async (t) => {
  workspace(t);
  await assert.rejects(buildTools(fixture, "unknown"), /Unknown tool/);
  await assert.rejects(
    buildTools({
      ...fixture,
      verify(_, [id]) {
        assert.equal(
          readdirSync(".").filter((name) => name.startsWith(".tool-check-"))
            .length,
          1,
        );
        if (id === "test.two") throw Error("fixture failed");
      },
    }),
    /fixture failed/,
  );
  assert.deepEqual(readdirSync(".").sort(), ["README.md", "policy.mjs"]);
});
