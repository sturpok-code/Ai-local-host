// All thresholds are screening settings or explicitly supplied by the reviewer.
// No machine, account, or live infrastructure changes are performed.
function need(ok) {
  if (!ok) throw new RangeError("Check input");
}
function num(v) {
  need(/^\d{1,10}([.,]\d{1,4})?$/.test(v));
  return Number(v.replace(",", "."));
}
function integer(v) {
  const n = num(v);
  need(Number.isInteger(n));
  return n;
}
function percent(v) {
  const n = num(v);
  need(n <= 100);
  return n;
}
function date(v) {
  need(
    /^20\d\d-\d\d-\d\d$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
  );
  return Date.parse(v);
}
const day = 86400000;
function age(older, asOf) {
  const n = (date(asOf) - date(older)) / day;
  need(n >= 0);
  return n;
}
function remaining(d, asOf) {
  return (date(d) - date(asOf)) / day;
}
function round(v, n = 2) {
  return Number(v.toFixed(n));
}
function ratio(good, total) {
  need(total > 0 && good <= total);
  return round((good / total) * 100);
}
function status(flag) {
  return flag ? "review" : "ok";
}
function days(v) {
  const x = integer(v);
  need(x <= 3650);
  return x;
}
function fixed(v, precision = 2) {
  need(new RegExp("^\\d{1,10}([.,]\\d{1," + precision + "})?$").test(v));
  const [whole, fraction = ""] = v.replace(",", ".").split(".");
  return BigInt(whole + fraction.padEnd(precision, "0"));
}
function money(c) {
  return (c / 100n).toString() + "." + String(c % 100n).padStart(2, "0");
}
const checks = {
  "infra.health": [
    4,
    ([, cpu, mem, disk]) => {
      const values = [cpu, mem, disk].map(percent);
      return {
        cpuPct: values[0],
        memoryPct: values[1],
        diskPct: values[2],
        screening: status(values.some((n) => n >= 90)),
      };
    },
  ],
  "infra.updates": [
    5,
    ([, last, asOf, needed, failed]) => {
      const ageDays = age(last, asOf),
        n = integer(needed),
        f = integer(failed);
      return {
        ageDays,
        needed: n,
        failed: f,
        screening: status(ageDays > 7 || n > 0 || f > 0),
      };
    },
  ],
  "infra.intune": [
    6,
    ([, os, version, state, last, asOf]) => {
      const ageDays = age(last, asOf);
      need(/^[\w. -]{1,60}$/.test(version));
      const windows = os.toLowerCase() === "windows";
      const build = windows
        ? version.match(/^10\.0\.(\d{4,5})(?:\.\d+)?$/)
        : null;
      const windowsClass = windows
        ? build
          ? Number(build[1]) >= 22000
            ? "11-era build (verify edition)"
            : "pre-11-era build"
          : "unknown"
        : "not Windows";
      return {
        ageDays,
        windowsClass,
        screening: status(
          state.toLowerCase() !== "compliant" ||
            ageDays > 7 ||
            (windows && (!build || Number(build[1]) < 22000)),
        ),
      };
    },
  ],
  "infra.backups": [
    5,
    ([, last, asOf, max, latest]) => {
      date(asOf);
      const maxAge = days(max),
        ageDays = last === "unknown" ? "unknown" : age(last, asOf);
      return {
        ageDays,
        screening: status(
          ageDays === "unknown" ||
            ageDays > maxAge ||
            latest.toLowerCase() !== "success",
        ),
      };
    },
  ],
  "infra.certificates": [
    4,
    ([, expiry, asOf, warning]) => {
      const remainingDays = remaining(expiry, asOf);
      return {
        remainingDays,
        screening: status(remainingDays <= days(warning)),
      };
    },
  ],
  "infra.network": [
    4,
    ([, total, good, target]) => {
      const n = integer(total),
        g = integer(good),
        availabilityPct = ratio(g, n);
      return {
        availabilityPct,
        missed: n - g,
        screening: status((g / n) * 100 < percent(target)),
      };
    },
  ],
  "infra.ups": [
    5,
    ([, charge, runtime, required, state]) => {
      const chargePct = percent(charge),
        runtimeMinutes = num(runtime),
        limit = num(required);
      return {
        chargePct,
        runtimeMinutes,
        screening: status(
          runtimeMinutes < limit || state.trim().toUpperCase() !== "OL",
        ),
      };
    },
  ],
  "infra.accounts": [
    5,
    ([, state, last, asOf, threshold]) => {
      need(["enabled", "disabled"].includes(state));
      date(asOf);
      const limit = days(threshold),
        ageDays = last === "unknown" ? "unknown" : age(last, asOf);
      return {
        ageDays,
        screening: status(
          state === "enabled" && (ageDays === "unknown" || ageDays >= limit),
        ),
      };
    },
  ],
  "infra.licences": [
    5,
    ([, purchased, assigned, active, price]) => {
      const p = integer(purchased),
        a = integer(assigned),
        u = integer(active),
        unit = fixed(price);
      need(u <= a);
      return {
        unassigned: p - a,
        assignedWithoutActivity: a - u,
        unassignedMonthlyEUR: money(BigInt(Math.max(0, p - a)) * unit),
        screening: status(a !== p || u !== a),
      };
    },
  ],
  "infra.capacity": [
    4,
    ([, used, capacity, growth]) => {
      const u = num(used),
        c = num(capacity),
        g = num(growth);
      need(c > 0 && u <= c);
      return {
        diskPct: ratio(u, c),
        monthsToFull:
          u === c ? 0 : g === 0 ? "no positive growth" : round((c - u) / g),
        screening: status(u / c >= 0.9 || (g > 0 && (c - u) / g <= 3)),
      };
    },
  ],
  "maint.lifecycle": [
    4,
    ([, warranty, replacement, asOf]) => {
      const warrantyDays = remaining(warranty, asOf),
        replacementDays = remaining(replacement, asOf);
      return {
        warrantyDays,
        replacementDays,
        screening: status(warrantyDays <= 30 || replacementDays <= 90),
      };
    },
  ],
  "maint.schedule": [
    3,
    ([, due, notice]) => {
      return {
        reminder: new Date(date(due) - days(notice) * day)
          .toISOString()
          .slice(0, 10),
      };
    },
  ],
  "maint.failures": [
    4,
    ([, scheduled, downtime, failures]) => {
      const s = num(scheduled),
        d = num(downtime),
        f = integer(failures),
        availabilityPct = ratio(s - d, s);
      need(d <= s);
      return {
        availabilityPct,
        downtimeHours: d,
        failures: f,
        meanOperatingHoursPerFailure: f
          ? round((s - d) / f)
          : "no failures recorded",
        screening: status(f > 0 || d > 0),
      };
    },
  ],
  "maint.parts": [
    4,
    ([, stock, min, incoming]) => {
      const s = integer(stock),
        m = integer(min),
        i = integer(incoming);
      return {
        shortfallNow: Math.max(0, m - s),
        shortfallAfterIncoming: Math.max(0, m - s - i),
        screening: status(s < m),
      };
    },
  ],
  "maint.energy": [
    3,
    ([, kwh, tariff]) => {
      const consumption = fixed(kwh, 4),
        price = fixed(tariff, 4);
      return {
        energyCostEUR: money((consumption * price + 500000n) / 1000000n),
      };
    },
  ],
  "maint.sla": [
    4,
    ([, due, within, target]) => {
      const n = integer(due),
        g = integer(within),
        slaPct = ratio(g, n);
      return {
        slaPct,
        missed: n - g,
        screening: status((g / n) * 100 < percent(target)),
      };
    },
  ],
  "maint.cost": [
    5,
    ([, repair, future, replacement, maintenance]) => {
      const a = fixed(repair) + fixed(future),
        b = fixed(replacement) + fixed(maintenance);
      return {
        repairScenarioEUR: money(a),
        replacementScenarioEUR: money(b),
        lowerCost: a === b ? "equal" : a < b ? "repair" : "replacement",
      };
    },
  ],
};
export function calculateInfrastructure(task, source) {
  const rule = checks[task];
  need(rule);
  const rows = source
    .split("\n")
    .map((row, i) => ({ row, line: i + 1 }))
    .filter((x) => x.row.trim());
  need(rows.length && rows.length <= 500);
  return rows.map(({ row, line }) => {
    const fields = row.split(/[|\t]/).map((s) => s.trim());
    need(fields.length === rule[0] && fields.every(Boolean));
    return { line, label: fields[0], evidence: row, ...rule[1](fields) };
  });
}
