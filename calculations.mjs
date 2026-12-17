import { calculateInfrastructure } from "./infrastructure.mjs";
import { diffLines } from "diff";

function requireValid(value) {
  if (!value) throw new RangeError("Check input");
}
function cents(s) {
  requireValid(/^-?\d{1,10}([.,]\d{1,2})?$/.test(s));
  const [whole, part = ""] = s.replace("-", "").split(/[.,]/);
  return BigInt(whole + part.padEnd(2, "0")) * (s.startsWith("-") ? -1n : 1n);
}
function money(n) {
  const a = n < 0n ? -n : n;
  return (
    (n < 0n ? "-" : "") + a / 100n + "." + String(a % 100n).padStart(2, "0")
  );
}
function date(s) {
  requireValid(
    /^20\d\d-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s),
  );
  return Date.parse(s);
}
export function calculate(task, source) {
  if (task.startsWith("infra.") || task.startsWith("maint."))
    return calculateInfrastructure(task, source);
  if (task === "legal.compare") {
    const parts = source.split(/\n---\n/);
    requireValid(parts.length === 2 && parts.every((x) => x.trim()));
    const delta = diffLines(...parts.map((x) => x.trimEnd() + "\n"), {
      maxEditLength: 2000,
      timeout: 500,
    });
    requireValid(delta);
    return delta
      .filter((x) => x.added || x.removed)
      .map((x) => ({
        label: x.added ? "+" : "−",
        evidence: x.value.trimEnd(),
      }));
  }
  const seen = new Set();
  const rows = source.split("\n").filter((x) => x.trim());
  requireValid(rows.length > 0 && rows.length <= 500);
  const result = rows.map((row, i) => {
    const fields = row.split(/[|\t]/).map((s) => s.trim());
    const [name, b, c, d] = fields;
    requireValid(
      fields.every(Boolean) &&
        fields.length ===
          (["finance.vat", "procurement.quotes"].includes(task) ? 4 : 3),
    );
    const item = { line: i + 1, label: name, evidence: row };
    switch (task) {
      case "finance.vat": {
        const key = JSON.stringify(
          [name, b].map((x) => x.normalize("NFKC").toLowerCase()),
        );
        const net = cents(c),
          rate = cents(d);
        requireValid(rate >= 0n && rate <= 10000n && net >= 0n);
        const tax = (net * rate + 5000n) / 10000n;
        Object.assign(item, {
          vat: money(tax),
          gross: money(net + tax),
          duplicate: seen.has(key),
        });
        seen.add(key);
        break;
      }
      case "finance.reconcile":
      case "management.kpi":
        item.delta = money(cents(c) - cents(b));
        if (task === "finance.reconcile") {
          const plan = cents(b),
            delta = cents(c) - plan;
          const abs = (n) => (n < 0n ? -n : n);
          item.variancePct =
            plan === 0n
              ? "—"
              : money(
                  (delta < 0n ? -1n : 1n) *
                    ((abs(delta) * 10000n + abs(plan) / 2n) / abs(plan)),
                );
        }
        break;
      case "procurement.quotes": {
        requireValid(
          /^\d{1,8}$/.test(c) &&
            Number(c) > 0 &&
            cents(b) >= 0n &&
            cents(d) >= 0n,
        );
        item.total = money(cents(b) * BigInt(c) + cents(d));
        break;
      }
      case "it.assets": {
        const key = name.toUpperCase();
        item.duplicate = seen.has(key);
        seen.add(key);
        break;
      }
      case "legal.renewals":
      case "procurement.contracts":
        requireValid(/^\d{1,3}$/.test(c));
        item.reminder = new Date(date(b) - Number(c) * 86400000)
          .toISOString()
          .slice(0, 10);
        break;
      case "project.schedule":
        requireValid(date(c) >= date(b));
        item.start = b;
        item.end = c;
        break;
      default:
        throw new RangeError();
    }
    return item;
  });
  if (task === "procurement.quotes") {
    // Computed totals can exceed the input field width.
    const amount = (x) => BigInt(x.total.replace(".", ""));
    result.sort((a, b) => Number(amount(a) - amount(b)));
    for (const row of result)
      row.aboveLowestEUR = money(amount(row) - amount(result[0]));
  }
  if (result[0].reminder)
    result.sort((a, b) => a.reminder.localeCompare(b.reminder));
  return result;
}
