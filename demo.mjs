import { handle } from "./worker.mjs";
import { catalog } from "./catalog.mjs";
for (const [task, role, , , labels, source] of catalog) {
  if (labels) continue;
  const result = await handle(
    { roles: [role], request: { action: "review", task, source } },
    {},
  );
  console.log(task, result.status, JSON.stringify(result.items?.[0]));
  if (result.status !== 200) process.exitCode = 1;
}
