import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Constant-time compare of the caller's staff code with the configured one.
 * An unset or blank configured code never matches (fail closed).
 */
export function codeMatches(given: string | undefined, expected: string | undefined): boolean {
  const want = expected?.trim();
  const got = given?.trim();
  if (!want || !got) return false;
  return timingSafeEqual(digest(got), digest(want));
}
