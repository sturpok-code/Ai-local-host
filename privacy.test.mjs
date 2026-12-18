import test from "node:test";
import assert from "node:assert/strict";
import { redactContacts } from "./review.mjs";
test("privacy patterns preserve line mapping", () => {
  const input = "demo@example.invalid\n+371 20000000\n20000000\n000000-00000\nLV00TEST0000000000000";
  assert.equal(redactContacts(input), "[email]\n[phone]\n[phone]\n[personal-id]\n[iban]");
});
test("ordinary text remains unchanged", () => {
  assert.equal(redactContacts("Review section 12\nTotal 150 EUR"), "Review section 12\nTotal 150 EUR");
});

import { classifyPrivacy, privacyAllowed } from "./privacy-policy.mjs";
test("restricted labelled synthetic fields are denied", () => {
 assert.equal(privacyAllowed("Medical diagnosis: fictional"), false);
 assert.equal(privacyAllowed("Pacienta diagnoze: fictional"), false);
 assert.equal(privacyAllowed("Review medical diagnosis policy"), true);
 assert.deepEqual(classifyPrivacy("demo@example.invalid").indicators, ["email"]);
});
