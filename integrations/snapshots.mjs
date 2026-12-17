// Adapt operator-authorized exports locally. No network calls, credentials or automatic collection.
function requireValid(value) {
  if (!value) throw new RangeError("Invalid or incomplete snapshot");
}
function field(value) {
  requireValid(
    typeof value === "string" &&
      value.trim() &&
      value.length <= 240 &&
      !/[|\t\r\n\p{C}]/u.test(value),
  );
  return value.trim();
}
function numeric(value) {
  requireValid(
    (typeof value === "string" || typeof value === "number") &&
      /^\d{1,12}(\.\d{1,12})?$/.test(String(value)),
  );
  const n = Number(value);
  requireValid(Number.isFinite(n));
  return n;
}
function textNumber(n) {
  requireValid(Number.isFinite(n) && n >= 0);
  return n.toFixed(4).replace(/\.?0+$/, "") || "0";
}
function day(value) {
  requireValid(
    typeof value === "string" &&
      /^20\d\d-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
  );
  return value;
}
function utcDay(value) {
  requireValid(
    typeof value === "string" &&
      /^20\d\d-\d\d-\d\dT/.test(value) &&
      /(Z|[+-]\d\d:\d\d)$/.test(value) &&
      Number.isFinite(Date.parse(value)),
  );
  return day(new Date(value).toISOString().slice(0, 10));
}
function rows(value) {
  requireValid(Array.isArray(value) && value.length > 0 && value.length <= 500);
  return value;
}
function table(data) {
  const result = rows(data)
    .map((row) => row.map((x) => field(String(x))).join(" | "))
    .join("\n");
  requireValid(result.length <= 40000);
  return result;
}
function distinct(data, key) {
  const map = new Map();
  for (const obj of rows(data)) {
    const name = field(key(obj));
    requireValid(!map.has(name));
    map.set(name, obj);
  }
  return map;
}
function vector(data, asOf) {
  requireValid(
    data?.status === "success" &&
      data?.data?.resultType === "vector" &&
      !data.warnings?.length &&
      !data.infos?.length,
  );
  return distinct(data.data.result, (x) => x.metric?.asset);
}
function sample(obj, asOf) {
  requireValid(Array.isArray(obj?.value) && obj.value.length === 2);
  const timestamp = numeric(obj.value[0]) * 1000;
  requireValid(new Date(timestamp).toISOString().slice(0, 10) === asOf);
  return numeric(obj.value[1]);
}
export const snapshotModes = {
  "infra.health": "prometheus-health",
  "infra.certificates": "prometheus-certs",
  "infra.intune": "intune",
  "infra.ups": "nut",
  "infra.updates": "wsus",
  "maint.schedule": "erpnext",
  "it.assets": "netbox",
};
export function convertSnapshot(task, envelope) {
  requireValid(
    envelope &&
      typeof envelope === "object" &&
      !Array.isArray(envelope) &&
      snapshotModes[task] === envelope.mode,
  );
  const asOf = day(envelope.asOf);
  let result;
  switch (envelope.mode) {
    case "intune": {
      const data = envelope.data;
      requireValid(!data?.["@odata.nextLink"]);
      const values = Array.isArray(data) ? data : data?.value;
      result = rows(values).map((x) => [
        field(x.deviceName),
        field(x.operatingSystem),
        field(x.osVersion),
        field(x.complianceState),
        utcDay(x.lastSyncDateTime),
        asOf,
      ]);
      break;
    }
    case "wsus":
      result = rows(envelope.data).map((x) => [
        field(x.device),
        day(x.lastReported),
        asOf,
        numeric(x.needed),
        numeric(x.failed),
      ]);
      break;
    case "prometheus-health": {
      const cpu = vector(envelope.cpu, asOf),
        memory = vector(envelope.memory, asOf),
        disk = vector(envelope.disk, asOf);
      requireValid(cpu.size === memory.size && cpu.size === disk.size);
      result = [...cpu].map(([name, value]) => [
        name,
        ...[value, memory.get(name), disk.get(name)].map((x) =>
          textNumber(sample(x, asOf)),
        ),
      ]);
      break;
    }
    case "prometheus-certs": {
      const expiry = vector(envelope.expiry, asOf),
        success = vector(envelope.success, asOf);
      requireValid(expiry.size === success.size);
      const warning = numeric(envelope.warningDays);
      requireValid(Number.isInteger(warning) && warning <= 3650);
      result = [...expiry].map(([name, value]) => {
        requireValid(sample(success.get(name), asOf) === 1);
        return [
          name,
          day(new Date(sample(value, asOf) * 1000).toISOString().slice(0, 10)),
          asOf,
          warning,
        ];
      });
      break;
    }
    case "nut": {
      requireValid(
        typeof envelope.data === "string" && envelope.data.length <= 20000,
      );
      const values = new Map();
      for (const line of envelope.data.split(/\r?\n/)) {
        const [key, ...rest] = line.split(": ");
        if (["battery.charge", "battery.runtime", "ups.status"].includes(key)) {
          requireValid(rest.length === 1 && !values.has(key));
          values.set(key, rest[0]);
        }
      }
      result = [
        [
          field(envelope.asset),
          numeric(values.get("battery.charge")),
          textNumber(numeric(values.get("battery.runtime")) / 60),
          numeric(envelope.requiredMinutes),
          field(values.get("ups.status")),
        ],
      ];
      break;
    }
    case "erpnext":
      // Export one row per approved maintenance task, with asset/task ID and confirmed next due date.
      // The caller must attest the complete chosen export, not an arbitrary unpaged response.
      requireValid(envelope.complete === true);
      result = rows(envelope.data?.data).map((x) => [
        field(x.asset_task),
        day(x.next_due_date),
        numeric(envelope.noticeDays),
      ]);
      break;
    case "netbox":
      requireValid(
        envelope.data?.next === null &&
          envelope.data?.previous === null &&
          envelope.data.count === envelope.data.results?.length,
      );
      result = rows(envelope.data.results).map((x) => [
        field(x.name),
        field(x.site?.name),
        field(x.status?.value),
      ]);
      break;
    default:
      throw new RangeError();
  }
  return table(result);
}
