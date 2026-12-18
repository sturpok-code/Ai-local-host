// Fixed starter tasks so catalogue reordering never expands permissions.
export const starter = {
  Legal: "legal.renewals",
  Finance: "finance.vat",
  Project: "project.schedule",
  Procurement: "procurement.quotes",
  IT: "it.assets",
  Management: "management.kpi",
  Infrastructure: "infra.health",
  Maintenance: "maint.schedule",
};
export function permitted([id, dept, , , labels], roles, config) {
  if (!config.selected.has(id)) return false;
  if (!roles.includes(dept))
    return !labels && starter[dept] === id && roles.includes(dept + "Entry");
  return !labels || (roles.includes("AI") && config.ai === "configured");
}
