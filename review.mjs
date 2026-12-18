// Keep complete lines. Include up to three prior lines when they fit alongside
// the next line. Drop overlap if it would push a valid input over 12 chunks.
function partition(lines, overlap, paragraphs = false) {
  const chunks = [];
  for (let i = 0; i < lines.length;) {
    let start = i,
      size = 0;
    while (
      overlap &&
      start > 0 &&
      i - start < 3 &&
      size + lines[start - 1].length + 1 + lines[i].length <= 4000
    ) {
      size += lines[--start].length + 1;
    }
    let boundary = i;
    const firstNew = i;
    while (i < lines.length && size + lines[i].length <= 4000) {
      size += lines[i].length + 1;
      if (paragraphs && size >= 3000 && !lines[i].trim()) boundary = i + 1;
      i++;
    }
    if (i < lines.length && boundary > firstNew) i = boundary;
    chunks.push({ start, end: i, text: lines.slice(start, i).join("\n") });
  }
  return chunks;
}
export async function reviewEvidence(
  source,
  classify,
  disconnected,
  screen,
  prepared = source,
) {
  const lines = prepared.split("\n");
  const original = source.split("\n");
  if (lines.length !== original.length) throw Error("Line mapping changed");
  if (
    original.some((line) => line.length > 4000) ||
    lines.some((line) => line.length > 4000)
  )
    throw new RangeError();
  let chunks = partition(lines, true, true);
  if (chunks.length > 12) chunks = partition(lines, true);
  if (chunks.length > 12) chunks = partition(lines, false);
  if (chunks.length > 12) throw new RangeError();
  // No section may reach the classifier until the entire submission clears.
  chunks = chunks.filter(({ text }) => text.trim());
  for (const { text } of chunks) {
    if (disconnected()) throw Error();
    if ((await screen(text)) !== true) return null;
  }
  const found = new Map(),
    ranges = [],
    models = new Set();
  let capped = false;
  for (const { start, end, text } of chunks) {
    if (disconnected()) throw Error();

    const result = await classify(text, start);
    if (!result) return null;
    if (result.model) models.add(result.model);
    if (result.capped || result.items.length === 25) capped = true;
    ranges.push([start + 1, end]);
    const seen = new Set();
    for (const item of result.items) {
      const line = start + item.line;
      const key = line + "|" + item.label;
      if (seen.has(key)) continue;
      seen.add(key);
      found.set(key, {
        ...item,
        support: (found.get(key)?.support ?? 0) + 1,
        line,
        evidence: original[line - 1],
      });
    }
  }
  return {
    items: [...found.values()].map((item) => {
      const sections = ranges.filter(
        ([a, b]) => item.line >= a && item.line <= b,
      ).length;
      return { ...item, sections };
    }),
    coverage: { ranges, lines: lines.length, capped, models: [...models] },
  };
}
// Pattern-based minimisation, not anonymisation or comprehensive DLP.
export function redactContacts(s) {
  return s
    .replace(/[\w.+-]{1,128}@[\w.-]{1,255}\.[a-z]{2,}/gi, "[email]")
    .replace(/\bLV\d{2}[A-Z]{4}(?:[ -]?\d){13}\b/gi, "[iban]")
    .replace(/\b\d{6}-\d{5}\b/g, "[personal-id]")
    .replace(/\+371[ -]?(?:\d[ -]?){7}\d/g, "[phone]")
    .replace(/\b(?:2\d{7})\b/g, "[phone]");
}
