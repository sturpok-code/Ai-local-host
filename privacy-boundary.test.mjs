import test from "node:test";
import assert from "node:assert/strict";
import { reviewEvidence, redactContacts } from "./review.mjs";

test("privacy boundary screens minimised text before classification", async () => {
 const source = "Contact fictional@example.invalid about a deadline";
 const calls = [];
 await reviewEvidence(source, async text => {
  calls.push("model");
  assert.ok(!text.includes("fictional@example.invalid"));
  return {items:[]};
 }, () => false, async text => {
  calls.push("guard");
  assert.ok(!text.includes("fictional@example.invalid"));
  return true;
 }, redactContacts(source));
 assert.deepEqual(calls, ["guard","model"]);
});
test("guard denial never reaches classifier", async () => {
 let called = false;
 await reviewEvidence("Fictional deadline", async () => {
  called = true;
  return {items:[]};
 }, () => false, async () => false, "Fictional deadline");
 assert.equal(called,false);
});
