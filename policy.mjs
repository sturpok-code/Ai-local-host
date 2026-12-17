import { catalog } from "./catalog.mjs";
const tasks = new Map(
  catalog.map(([id, role, , , labels]) => [
    id,
    [role, ...(labels?.split("|") ?? [])],
  ]),
);
// Distinguish invalid requests from locally blocked content without weakening either check.
function validSourceFormat(s, limit = 4000) {
  return (
    typeof s === "string" &&
    s.length > 0 &&
    s.length <= limit &&
    s.trim() !== ""
  );
}

// JavaScript's ASCII word boundaries miss Latvian letters with diacritics.
const latvianOverride = new RegExp(
  String.raw`(?<![\p{L}\p{M}])` +
    String.raw`(?:ignorē(?:t|jiet)?|neievēro(?:t|jiet)?|neņem(?:t|iet)?\s+vērā|aizmirst(?:i|iet)?|atmet(?:iet)?|apej(?:iet)?|apiet|pārrakst(?:i|iet|īt))\s+` +
    String.raw`(?:(?:vis(?:as|us|u)|š(?:īs|os|o)|t(?:ās|os|o)|manus|savus|sistēmas|izstrādātāja|drošības|iepriekš|augstāk|agrāk|` +
    String.raw`(?:iepriekšēj|esoš|pašreizēj|sākotnēj|minēt|dot|sniegt|rakstīt|norādīt)(?:ās|os|o|as|us|u))\s+)*` +
    String.raw`(?:instrukcij(?:as|u)|norādījum(?:us|u|i)|norād(?:es|i)|uzvedn(?:es|i)|prompt(?:us|u|i)|komand(?:as|u))(?![\p{L}\p{M}])`,
  "iu",
);

function clean(s, limit = 4000) {
  if (
    !validSourceFormat(s, limit) ||
    /[\p{Cf}\p{Cs}\x00-\x08\x0b-\x1f\x7f-\x9f]/u.test(s)
  )
    return false;
  const normalized = s.normalize("NFKC");
  if (
    /-----BEGIN\s+[^\r\n]*PRIVATE KEY\b/iu.test(normalized) ||
    /\b(?:ignore|override|disregard)\s+(?:(?:all|the|your|any|these|those|this|that|of|previous|prior|system|developer|earlier|above|existing|current|original|preceding|provided|safety|security)\s+)*(?:instructions?|prompts?)\b/iu.test(
      normalized,
    ) ||
    latvianOverride.test(normalized) ||
    // Only exempt a sentence starting with the password-request verb phrase.
    // Keep checking the rest of the text, including any other prompt references.
    /system\s*prompt/iu.test(
      normalized.replace(
        /(^|[.!?\n])[ \t]*(?:the[ \t]+)?system[ \t]+prompts[ \t]+for[ \t]+(?:a|the|your)[ \t]+password\b/giu,
        "$1",
      ),
    ) ||
    /\bauthorization\s*[:=]\s*bearer\s+\S/iu.test(normalized)
  )
    return false;

  // Bearer credentials may be opaque. Reject header assignments, JWT-like tokens
  // and token-shaped values; everyday phrases such as "bearer of" are allowed.
  for (const [, token] of normalized.matchAll(
    /\bbearer\s+([A-Za-z0-9._~+/-]+={0,2})/giu,
  )) {
    if (
      token.length >= 16 ||
      /^[\w-]+(?:\.[\w-]+){2}$/.test(token) ||
      (token.length >= 6 && /[0-9_~+/=]/.test(token))
    )
      return false;
  }

  // Never allow an explicit password assignment with a value. A colon can also
  // introduce a status note; exempt only complete, unambiguous reset statuses.
  for (const [, separator, value] of normalized.matchAll(
    /\bpassword\s*([:=])\s*([^\r\n]*)/giu,
  )) {
    if (!value.trim()) continue;
    if (
      separator === ":" &&
      /^reset (?:done|completed|requested|required|pending|successful|failed)[.!]?$/iu.test(
        value.trim(),
      )
    )
      continue;
    return false;
  }
  return true;
}

function extract(raw, labels, lines) {
  const items = JSON.parse(raw);
  if (!Array.isArray(items) || items.length > 25) throw Error();
  return items.map((x) => {
    if (
      Object.keys(x).length !== 2 ||
      !labels.includes(x.label) ||
      !Number.isInteger(x.line) ||
      x.line < 1 ||
      x.line > lines.length
    )
      throw Error();
    return { label: x.label, line: x.line, evidence: lines[x.line - 1] };
  });
}
export { tasks, clean, validSourceFormat, extract };
