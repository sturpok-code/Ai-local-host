import { readFileSync } from "node:fs";
import fixtures from "./evaluation.json" with { type: "json" };
import { tasks } from "./policy.mjs";
export function evaluate(actual) {
  if (
    !actual ||
    Array.isArray(actual) ||
    Object.keys(actual).length !== fixtures.length
  )
    throw Error("Supply every fixture ID exactly once");
  const totals = new Map(),
    errors = [];
  for (const { id, task, source, language, expected } of fixtures) {
    const rows = actual[id];
    const valid = (p) =>
      Array.isArray(p) &&
      p.length === 2 &&
      Number.isInteger(p[0]) &&
      p[0] >= 1 &&
      p[0] <= source.split("\n").length &&
      tasks.get(task).slice(1).includes(p[1]);
    if (!Array.isArray(rows) || !rows.every(valid) || !expected.every(valid))
      throw Error("Invalid results for " + id);
    const pairs = (list) => new Set(list.map((p) => JSON.stringify(p)));
    const found = pairs(rows),
      truth = pairs(expected);
    const missed = [...truth].filter((p) => !found.has(p)),
      extra = [...found].filter((p) => !truth.has(p));
    if (missed.length || extra.length)
      errors.push({
        id,
        missed: missed.map((p) => JSON.parse(p)),
        extra: extra.map((p) => JSON.parse(p)),
      });
    for (const key of ["overall", language, task]) {
      const t = totals.get(key) ?? { cases: 0, tp: 0, fp: 0, fn: 0 };
      t.cases++;
      t.tp += truth.size - missed.length;
      t.fp += extra.length;
      t.fn += missed.length;
      totals.set(key, t);
    }
  }
  const divide = (n, d) => (d ? n / d : null);
  return {
    scores: Object.fromEntries(
      [...totals].map(([key, t]) => [
        key,
        {
          ...t,
          precision: divide(t.tp, t.tp + t.fp),
          recall: divide(t.tp, t.tp + t.fn),
          f1: divide(2 * t.tp, 2 * t.tp + t.fp + t.fn),
        },
      ]),
    ),
    errors,
  };
}
if (import.meta.main)
  console.log(
    JSON.stringify(
      evaluate(JSON.parse(readFileSync(process.argv[2], "utf8"))),
      null,
      2,
    ),
  );
