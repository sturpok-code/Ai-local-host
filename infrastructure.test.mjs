import assert from "node:assert/strict";
import { calculate } from "./calculations.mjs";
import { convertSnapshot } from "./integrations/snapshots.mjs";
const one = (task, source) => calculate(task, source)[0];
const check = (task, source, key, val) =>
  assert.equal(one(task, source)[key], val, task);
const asOf = "2027-01-12";
check("infra.health", "A | 80 | 89 | 90", "screening", "review");
check("infra.health", "A | 0 | 10 | 50", "screening", "ok");
check("infra.updates", "A | 2027-01-01 | " + asOf + " | 0 | 0", "ageDays", 11);
check(
  "infra.updates",
  "A | " + asOf + " | " + asOf + " | 0 | 0",
  "screening",
  "ok",
);
check(
  "infra.intune",
  "A | Windows | 10.0.19045 | compliant | " + asOf + " | " + asOf,
  "screening",
  "review",
);
check(
  "infra.intune",
  "A | Windows | 10.0.26100.1 | compliant | " + asOf + " | " + asOf,
  "screening",
  "ok",
);
check(
  "infra.intune",
  "A | Windows | 10.0 | compliant | " + asOf + " | " + asOf,
  "windowsClass",
  "unknown",
);
check(
  "infra.backups",
  "A | unknown | " + asOf + " | 3 | success",
  "screening",
  "review",
);
check(
  "infra.backups",
  "A | " + asOf + " | " + asOf + " | 3 | failed",
  "screening",
  "review",
);
check(
  "infra.certificates",
  "A | 2027-01-01 | " + asOf + " | 30",
  "remainingDays",
  -11,
);
check("infra.network", "A | 1000 | 999 | 99.95", "screening", "review");
check("infra.network", "A | 1000 | 999 | 99.9", "availabilityPct", 99.9);
check("infra.ups", "A | 100 | 20 | 30 | OL", "screening", "review");
check("infra.ups", "A | 100 | 40 | 30 | OB", "screening", "review");
check(
  "infra.accounts",
  "A | enabled | unknown | " + asOf + " | 90",
  "screening",
  "review",
);
check(
  "infra.licences",
  "A | 120 | 100 | 90 | 15",
  "unassignedMonthlyEUR",
  "300.00",
);
check("infra.licences", "A | 90 | 100 | 90 | 15", "unassigned", -10);
check("infra.capacity", "A | 640 | 1000 | 30", "monthsToFull", 12);
check("infra.capacity", "A | 1000 | 1000 | 0", "monthsToFull", 0);
check(
  "maint.lifecycle",
  "A | 2027-01-01 | 2027-02-01 | " + asOf,
  "warrantyDays",
  -11,
);
check("maint.schedule", "A | 2028-03-01 | 1", "reminder", "2028-02-29");
check("maint.failures", "A | 620 | 14 | 7", "availabilityPct", 97.74);
check(
  "maint.failures",
  "A | 620 | 14 | 7",
  "meanOperatingHoursPerFailure",
  86.57,
);
check("maint.parts", "A | 4 | 10 | 3", "shortfallAfterIncoming", 3);
check("maint.energy", "A | 100.5555 | 0.1812", "energyCostEUR", "18.22");
check("maint.energy", "A | 0.5 | 0.01", "energyCostEUR", "0.01");
check("maint.sla", "A | 50 | 47 | 95", "slaPct", 94);
check("maint.cost", "A | 300 | 1200 | 3500 | 200", "lowerCost", "repair");
for (const [task, input] of [
  ["infra.health", "A | 101 | 1 | 1"],
  ["infra.updates", "A | 2027-01-13 | " + asOf + " | 0 | 0"],
  ["infra.updates", "A | " + asOf + " | " + asOf + " | 1.5 | 0"],
  ["infra.backups", "A | 2027-02-30 | " + asOf + " | 3 | success"],
  ["infra.network", "A | 0 | 0 | 95"],
  ["infra.network", "A | 100 | 101 | 95"],
  ["infra.ups", "A | 101 | 15 | 30 | OL"],
  ["infra.accounts", "A | active | unknown | " + asOf + " | 90"],
  ["infra.licences", "A | 120 | 100 | 101 | 15"],
  ["infra.capacity", "A | 101 | 100 | 1"],
  ["maint.schedule", "A | 2027-02-29 | 2"],
  ["maint.failures", "A | 10 | 11 | 1"],
  ["maint.parts", "A | -1 | 2 | 3"],
  ["maint.energy", "A | 1.11111 | 0.01"],
  ["maint.sla", "A | 50 | 51 | 95"],
  ["maint.cost", "A | 300.001 | 1200 | 3500 | 200"],
])
  assert.throws(() => calculate(task, input), RangeError, task);
const v = (name, value) => ({
  status: "success",
  data: {
    resultType: "vector",
    result: [
      {
        metric: { asset: name },
        value: [Date.parse(asOf) / 1000, String(value)],
      },
    ],
  },
});
const i = {
  mode: "intune",
  asOf,
  data: {
    value: [
      {
        deviceName: "Test PC",
        operatingSystem: "Windows",
        osVersion: "10.0.19045",
        complianceState: "noncompliant",
        lastSyncDateTime: asOf + "T11:00:00Z",
      },
    ],
  },
};
const s = [
  ["infra.intune", i, "screening", "review"],
  [
    "infra.updates",
    {
      mode: "wsus",
      asOf,
      data: [{ device: "Test", lastReported: asOf, needed: 0, failed: 1 }],
    },
    "failed",
    1,
  ],
  [
    "infra.health",
    {
      mode: "prometheus-health",
      asOf,
      cpu: v("A", 20),
      memory: v("A", 75),
      disk: v("A", 92),
    },
    "diskPct",
    92,
  ],
  [
    "infra.certificates",
    {
      mode: "prometheus-certs",
      asOf,
      expiry: v("A", Date.parse("2027-02-01") / 1000),
      success: v("A", 1),
      warningDays: 30,
    },
    "remainingDays",
    20,
  ],
  [
    "infra.ups",
    {
      mode: "nut",
      asOf,
      asset: "UPS Test",
      data: "battery.charge: 95\nbattery.runtime: 1800\nups.status: OL",
      requiredMinutes: 20,
    },
    "runtimeMinutes",
    30,
  ],
  [
    "maint.schedule",
    {
      mode: "erpnext",
      asOf,
      complete: true,
      data: { data: [{ asset_task: "TestA", next_due_date: "2027-02-01" }] },
      noticeDays: 7,
    },
    "reminder",
    "2027-01-25",
  ],
  [
    "it.assets",
    {
      mode: "netbox",
      asOf,
      data: {
        count: 1,
        next: null,
        previous: null,
        results: [
          { name: "A", site: { name: "Test" }, status: { value: "active" } },
        ],
      },
    },
    "duplicate",
    false,
  ],
];
for (const [task, env, key, val] of s)
  check(task, convertSnapshot(task, env), key, val);
assert.throws(
  () =>
    convertSnapshot("infra.intune", {
      ...i,
      data: { ...i.data, "@odata.nextLink": "next" },
    }),
  RangeError,
);
assert.throws(
  () => convertSnapshot("infra.health", { ...s[2][1], disk: v("B", 92) }),
  RangeError,
);
assert.throws(
  () =>
    convertSnapshot("infra.certificates", { ...s[3][1], success: v("A", 0) }),
  RangeError,
);
assert.throws(
  () => convertSnapshot("infra.health", { ...s[2][1], asOf: "2027-01-13" }),
  RangeError,
);
assert.throws(
  () =>
    convertSnapshot("infra.intune", {
      ...i,
      data: { value: [{ ...i.data.value[0], deviceName: "A|B" }] },
    }),
  RangeError,
);
assert.throws(
  () => convertSnapshot("maint.schedule", { ...s[5][1], complete: false }),
  RangeError,
);
assert.throws(
  () =>
    convertSnapshot("it.assets", {
      ...s[6][1],
      data: { ...s[6][1].data, next: "next" },
    }),
  RangeError,
);
console.log(
  "Infrastructure arithmetic, invalid-input and all seven snapshot adapters passed",
);
