import { catalog } from "../catalog.mjs";
const depts = [
  "Legal",
  "Finance",
  "Project",
  "Procurement",
  "IT",
  "Management",
  "Infrastructure",
  "Maintenance",
];
const first = [
  "legal.renewals",
  "finance.vat",
  "project.schedule",
  "procurement.quotes",
  "it.assets",
  "management.kpi",
  "infra.health",
  "maint.schedule",
];
export const people = depts
  .flatMap((dept, i) => [
    { name: "mi" + i + "entry", groups: [dept + "Entry"], first: first[i] },
    { name: "mi" + i + "user", groups: [dept] },
    { name: "mi" + i + "analyst", groups: [dept, "AI"] },
    { name: "mi" + i + "manager", groups: [dept, "AI", dept + "Manager"] },
  ])
  .concat([
    { name: "miNone", groups: [] },
    { name: "miMonitor", groups: ["Monitor"] },
    { name: "miAI", groups: ["AI"] },
    { name: "miAdmin", groups: ["Admin"] },
    { name: "miMulti", groups: ["Finance", "IT"] },
    { name: "miMixed", groups: ["Admin", "Maintenance"] },
    { name: "miOrphan", groups: ["FinanceManager"] },
  ]);
export const tasks = catalog.map(([id, dept, , , ai, sample]) => ({
  id,
  dept,
  ai: !!ai,
  sample: ai ? "Fictional note." : sample,
}));
if (import.meta.main) console.log(JSON.stringify({ people, tasks }));
