// Conservative indicators, not a comprehensive personal-data classifier.
// Never use a negative result as proof that a document contains no personal data.
export function classifyPrivacy(text) {
  if (typeof text !== "string") throw new TypeError("Expected text");
  const s = text.normalize("NFKC");
  const indicators = [];
  if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(s)) indicators.push("email");
  if (/\b\d{6}-\d{5}\b/.test(s)) indicators.push("personal-id");
  if (/\bLV\d{2}[A-Z]{4}(?:[ -]?\d){13}\b/i.test(s)) indicators.push("iban");
  if (/\+371[ -]?(?:\d[ -]?){7}\d|\b2\d{7}\b/.test(s)) indicators.push("phone");
  if (/(?:medical diagnosis|patient diagnosis|genetic test result|HIV status|political affiliation|trade union membership|sexual orientation|reliģiskā pārliecība|medicīniskā diagnoze|pacienta diagnoze)\s*[:=]/iu.test(s)) indicators.push("restricted-indicator");
  return { indicators, restricted: indicators.includes("restricted-indicator") };
}
export function privacyAllowed(text) {
  return !classifyPrivacy(text).restricted;
}
