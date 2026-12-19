import assert from "node:assert/strict";
import { buildTools } from "./packaging/build.mjs";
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

async function verify(base, [id, role, , , labels, sample], other) {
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

function instructions([id, role, en, lv, labels]) {
  return `# ${en} / ${lv}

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
`;
}

const count = await buildTools(
  {
    catalog,
    edition: "windows",
    files,
    manifests: { "package.json": [] },
    verify,
    instructions,
  },
  process.argv[2],
);
console.log("Verified single-tool archives:", count);
