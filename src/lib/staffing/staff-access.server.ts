import { getRequest } from "@tanstack/react-start/server";
import { assertSameSiteRequest } from "@/lib/auth/isolation.server";
import { getSessionUser } from "@/lib/auth/verify.server";
import { codeMatches } from "./staff-code.server.ts";

/**
 * Server-only check for the practice calendar (`loadPracticeCalendar`).
 *
 * The board shows real appointments (client names, barns, notes), so the
 * server function must not answer anyone who simply finds the URL. A caller is
 * let in when EITHER:
 *  - they send the staff access code (`BARNBOARD_ACCESS_CODE`, set in Netlify
 *    → Site configuration → Environment variables), or
 *  - they have a signed-in Better Auth session.
 *
 * Fails closed: with no code configured and no session, nobody gets in.
 */
export class StaffAccessError extends Error {
  readonly status = 401;
  constructor() {
    super("StaffCodeRequired");
    this.name = "StaffAccessError";
  }
}

export async function assertStaffAccess(code: string | undefined, bearerToken?: string): Promise<void> {
  assertSameSiteRequest();
  if (codeMatches(code, process.env.BARNBOARD_ACCESS_CODE)) return;
  if (getRequest()) {
    try {
      const user = await getSessionUser(bearerToken);
      if (user) return;
    } catch {
      /* no session store reachable: fall through to refuse */
    }
  }
  throw new StaffAccessError();
}
