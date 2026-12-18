import { starter } from "./access.mjs";
import { catalog } from "./catalog.mjs";
const known = new Set(catalog.map(([id]) => id));

export function validTag(tag) {
  return (
    typeof tag === "string" &&
    /^[a-z0-9][a-z0-9._-]{0,62}(:[a-z0-9._-]+)?$/i.test(tag) &&
    !/cloud/i.test(tag)
  );
}

// An absent allowlist preserves existing installations. A bad one disables reviews.
export function configuration(env) {
  const selected =
    env.MI_TASKS === undefined
      ? [...known]
      : env.MI_TASKS.split(",").map((x) => x.trim());
  const valid =
    selected.every((id) => known.has(id)) &&
    new Set(selected).size === selected.length;
  const ai =
    env.MI_AI_ENABLED !== "true"
      ? "off"
      : validTag(env.MI_MODEL) && validTag(env.MI_GUARD)
        ? "configured"
        : "invalid";
  return { valid, selected: new Set(valid ? selected : []), ai };
}

export function overview(config, mapped, counts, since, estimates) {
  const groups = new Set(mapped);
  const tasks = catalog.map(([id, role, en, lv, labels]) => {
    const state = !config.valid
      ? "invalidList"
      : !config.selected.has(id)
        ? "excluded"
        : !groups.has(role) &&
            !(starter[role] === id && groups.has(role + "Entry"))
          ? "group"
          : !labels
            ? "ready"
            : config.ai === "off"
              ? "aiOff"
              : config.ai === "invalid"
                ? "models"
                : !groups.has("AI")
                  ? "aiGroup"
                  : "ready";
    return {
      id,
      role,
      en,
      lv,
      ai: !!labels,
      state,
      estimate: estimates?.[id],
      count: counts?.[id] ?? 0,
    };
  });
  return {
    status: 200,
    tasks,
    ai: config.ai,
    since,
    checked: new Date().toISOString(),
  };
}
