import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "./worker.mjs";
import { catalog } from "./catalog.mjs";
import { parseCloud, plan } from "./gateway/wwwroot/plan.js";
const mapped = [...new Set(catalog.map((x) => x[1])), "AI", "Admin"];
const env = { MI_AI_ENABLED: "true", MI_MODEL: "local", MI_GUARD: "guard" };
const overview = (settings = env, groups = mapped) =>
  handle(
    {
      roles: ["Admin"],
      mapped: groups,
      counts: { "maint.cost": 5 },
      request: { action: "admin" },
    },
    settings,
  );
test("Admin is separate from task permissions and cannot be self-assigned", async () => {
  for (const roles of [[], ["IT"], ["AI"], ["Maintenance"]]) {
    const r = await handle(
      { roles, request: { action: "admin", roles: ["Admin"], mapped } },
      env,
    );
    assert.equal(r.status, 403);
  }
  const request = {
    action: "review",
    task: "maint.cost",
    source: "Fiction | 1 | 2 | 3 | 4",
  };
  assert.equal((await handle({ roles: ["Admin"], request }, env)).status, 403);
  const list = await handle(
    { roles: ["Admin"], request: { action: "list" } },
    env,
  );
  assert.ok(list.admin);
  assert.deepEqual(list.tasks, []);
  assert.equal(
    (await handle({ roles: ["Admin"], request: { action: "admin" } }, env))
      .status,
    403,
  );
});
test("Summary exposes catalogue, status and aggregate counts only", async () => {
  const r = await overview({
    ...env,
    MI_MODEL: "fictional-secret-tag",
    MI_SID_IT: "sensitive-group",
  });
  assert.equal(r.tasks.length, 39);
  assert.equal(r.tasks.filter((x) => x.ai).length, 13);
  assert.equal(r.tasks.find((x) => x.id === "maint.cost").count, 5);
  assert.ok(r.tasks.every((x) => x.state === "ready"));
  assert.doesNotMatch(
    JSON.stringify(r),
    /fictional-secret-tag|sensitive-group|sample|evidence":|source":/,
  );
  for (const [settings, groups, state] of [
    [{}, mapped, "aiOff"],
    [env, ["Admin", "IT"], "aiGroup"],
    [env, ["Admin"], "group"],
    [{ ...env, MI_MODEL: "a:cloud" }, mapped, "models"],
  ]) {
    const report = await overview(settings, groups);
    assert.equal(report.tasks.find((x) => x.id === "it.tickets").state, state);
  }
});
test("MI_TASKS restricts both listing and execution without granting any roles", async () => {
  for (const value of [
    "",
    "typo",
    "maint.parts,maint.parts",
    "maint.parts,missing",
    "maint.parts",
  ]) {
    const config = { MI_TASKS: value };
    const r = await overview(config);
    assert.equal(
      r.tasks.filter((x) => x.state === "ready").length,
      value === "maint.parts" ? 1 : 0,
    );
    const roles = ["Maintenance"];
    const list = await handle({ roles, request: { action: "list" } }, config);
    assert.deepEqual(
      list.tasks?.map((x) => x.id) ?? [],
      value === "maint.parts" ? ["maint.parts"] : [],
    );
    const result = await handle(
      {
        roles,
        request: {
          action: "review",
          task: "maint.cost",
          source: "Fiction | 1 | 2 | 3 | 4",
        },
      },
      config,
    );
    assert.equal(result.status, 403);
  }
  assert.equal(
    (
      await handle(
        { roles: ["IT"], request: { action: "list" } },
        { MI_TASKS: "maint.parts" },
      )
    ).status,
    403,
  );
});
test("Cloud reports accept only known task IDs, mode and timestamp", async () => {
  const { tasks } = await overview();
  const base = {
    checked: new Date().toISOString(),
    mode: "pilot",
    enabled: ["maint.cost", "maint.parts"],
  };
  const cloud = parseCloud(JSON.stringify(base), tasks);
  for (const dirty of [
    { enabled: [] },
    { enabled: ["wrong"] },
    { enabled: ["maint.cost", "maint.cost"] },
    { token: "sensitive" },
    { checked: "x" },
    { mode: "other" },
  ])
    assert.throws(() =>
      parseCloud(JSON.stringify({ ...base, ...dirty }), tasks),
    );
  assert.equal(
    plan(tasks, cloud, "cloud", new Set(["maint.cost"])),
    "MI_TASKS=maint.parts",
  );
  assert.equal(plan(tasks, cloud, "cloud", cloud.enabled), null);
  assert.equal(plan(tasks, null, "cloud", new Set()), null);
  assert.equal(plan(tasks, cloud, "local", new Set()), null);
  const limited = await overview({}, ["Maintenance"]);
  assert.doesNotMatch(
    plan(limited.tasks, null, "local", new Set(["maint.cost"])),
    /it\.|maint.cost|legal\./,
  );
});

test("Dashboard reports per-team availability and separates reviews from estimates", async () => {
  const request = { action: "admin" };
  const input = {
    request, mapped, roles: ["Admin"],
    counts: { "maint.parts": 20, "maint.energy": 6, "maint.schedule": 8, "finance.vat": 14 },
    estimates: { "maint.parts": { minutes: 24, reports: 8 } },
  };
  const { tasks } = await handle(input, {});
  const split = {};
  for (const { role, ai, state } of tasks) {
    assert.equal(state, ai ? "aiOff" : "ready");
    (split[role] ??= [0, 0])[Number(ai)]++;
  }
  assert.deepEqual(split, {
    Infrastructure: [10, 3], Maintenance: [7, 0], Legal: [2, 2], Finance: [2, 2],
    Procurement: [2, 1], Project: [1, 2], IT: [1, 2], Management: [1, 1],
  });
  assert.equal(tasks.reduce((sum, task) => sum + task.count, 0), 48);
  const parts = tasks.find((task) => task.id === "maint.parts");
  assert.equal(parts.count, 20);
  assert.deepEqual(parts.estimate, { minutes: 24, reports: 8 });
  assert.ok(tasks.every((task) => task === parts || task.estimate === undefined));
  assert.deepEqual(await handle({ ...input, roles: ["Maintenance", "MaintenanceManager"] }, {}), { status: 403 });
});
