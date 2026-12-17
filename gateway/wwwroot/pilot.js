export const columns = new Map([
  ["finance.vat", ["line", "vat", "gross", "duplicate"]],
  ["finance.reconcile", ["line", "delta", "variancePct"]],
  ["procurement.quotes", ["line", "total", "aboveLowestEUR"]],
  ["management.kpi", ["line", "delta"]],
]);
// Export only fixed headers and numeric or boolean results. Join by input row.
export function spreadsheet(task, items) {
  const keys = columns.get(task);
  return [
    keys.join(","),
    ...items.map((row) =>
      keys
        .map((k) => {
          const v = String(row[k]);
          if (v === "—") return "";
          if (!/^(?:true|false|-?\d+(?:\.\d+)?)$/.test(v))
            throw Error("Invalid cell");
          return v;
        })
        .join(","),
    ),
  ].join("\r\n");
}
export function priority({ support, sections }) {
  return support < sections ? 0 : sections > 1 ? 2 : 1;
}
