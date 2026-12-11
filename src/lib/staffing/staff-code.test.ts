import { test } from "node:test";
import assert from "node:assert/strict";
import { codeMatches } from "./staff-code.server.ts";

test("staff code: matches only the configured code", () => {
  assert.equal(codeMatches("barn-2026", "barn-2026"), true);
  assert.equal(codeMatches(" barn-2026 ", "barn-2026"), true);
  assert.equal(codeMatches("barn-2025", "barn-2026"), false);
  assert.equal(codeMatches("barn", "barn-2026"), false);
});

test("staff code: fails closed when nothing is configured or sent", () => {
  assert.equal(codeMatches("anything", undefined), false);
  assert.equal(codeMatches("anything", "   "), false);
  assert.equal(codeMatches(undefined, "barn-2026"), false);
  assert.equal(codeMatches("", "barn-2026"), false);
});
