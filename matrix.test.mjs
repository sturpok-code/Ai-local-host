import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { people, tasks } from "./lab/profiles.mjs";
import { handle } from "./worker.mjs";
const directory =
  process.env.MI_LAB_DIRECTORY &&
  JSON.parse(readFileSync(process.env.MI_LAB_DIRECTORY, "utf8"));
for (const ai of [false, true])
  test("Access matrix AI " + ai, async () => {
    let denied = 0,
      permitted = 0,
      gated = 0;
    const env = {
      MI_AI_ENABLED: String(ai),
      MI_MODEL: "local",
      MI_GUARD: "guard",
    };
    for (const { name, groups, first } of people) {
      const roles = directory ? directory[name] : groups;
      assert.deepEqual([...roles].sort(), [...groups].sort(), name);
      const send = (request, call) =>
        handle(
          {
            roles,
            request: { ...request, roles: ["Admin", "AI"] },
            mapped: groups,
          },
          env,
          call,
        );
      const allowed = tasks.filter(
        (x) =>
          x.id === first ||
          (groups.includes(x.dept) && (!x.ai || (ai && groups.includes("AI")))),
      );
      const list = await send({ action: "list" });
      assert.equal(
        list.status,
        allowed.length || groups.includes("Admin") ? 200 : 403,
      );
      assert.deepEqual(
        list.tasks?.map((x) => x.id) ?? [],
        allowed.map((x) => x.id),
      );
      assert.deepEqual(
        list.tasks?.filter((x) => x.approve).map((x) => x.id) ?? [],
        allowed
          .filter((x) => !x.ai && groups.includes(x.dept + "Manager"))
          .map((x) => x.id),
      );
      const admin = await send({ action: "admin" });
      assert.equal(admin.status, groups.includes("Admin") ? 200 : 403);
      for (const x of tasks) {
        let calls = 0;
        const r = await send(
          { action: "review", task: x.id, source: x.sample },
          async () => {
            calls++;
            return { safe: false };
          },
        );
        const ok = allowed.includes(x);
        assert.equal(
          r.status,
          ok ? (x.ai ? 422 : 200) : 403,
          name + " " + x.id,
        );
        assert.equal(calls, Number(ok && x.ai));
        if (!ok) {
          assert.deepEqual(r, { status: 403 });
          denied++;
        } else if (x.ai) gated++;
        else permitted++;
      }
    }
    console.log({ profiles: people.length, ai, denied, permitted, gated });
  });
