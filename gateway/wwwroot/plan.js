// Treat imported reports as untrusted display data. Never load a URL or apply a policy.
export function parseCloud(raw, tasks, now = Date.now()) {
  const report = JSON.parse(raw);
  const ids = new Set(tasks.map((x) => x.id));
  if (
    !report ||
    Object.keys(report).sort().join() !== "checked,enabled,mode" ||
    !["pilot", "enterprise"].includes(report.mode) ||
    typeof report.checked !== "string" ||
    !Number.isFinite(Date.parse(report.checked)) ||
    new Date(report.checked).toISOString() !== report.checked ||
    Date.parse(report.checked) > now + 300000 ||
    !Array.isArray(report.enabled) ||
    report.enabled.length === 0 ||
    !report.enabled.every((id) => ids.has(id)) ||
    new Set(report.enabled).size !== report.enabled.length
  )
    throw Error("Invalid snapshot");
  return {
    checked: report.checked,
    mode: report.mode,
    enabled: new Set(report.enabled),
  };
}
export function plan(tasks, cloud, target, removed) {
  if (!["local", "cloud"].includes(target) || (target === "cloud" && !cloud))
    return null;
  const current = tasks.filter((x) =>
    target === "local" ? x.state === "ready" : cloud.enabled.has(x.id),
  );
  const remaining = current.filter((x) => !removed.has(x.id));
  if (!remaining.length || remaining.length === current.length) return null;
  return "MI_TASKS=" + remaining.map((x) => x.id).join(",");
}
