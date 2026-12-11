import { createMiddleware } from "@tanstack/react-start";

/**
 * Staff gate for the practice calendar server function. The browser sends the
 * staff access code saved on this device (and the preview bearer token, if
 * any); the server checks it in `staff-access.server.ts`.
 */
export const STAFF_CODE_KEY = "barnboard-staff-code";
export const STAFF_CODE_REQUIRED = "StaffCodeRequired";

export function getStaffCode(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage.getItem(STAFF_CODE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setStaffCode(code: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (code && code.trim()) window.localStorage.setItem(STAFF_CODE_KEY, code.trim());
    else window.localStorage.removeItem(STAFF_CODE_KEY);
  } catch {
    /* private mode: the code just isn't remembered */
  }
}

export const staffAccessMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { getBearerToken } = await import("@/lib/auth/client");
    return next({
      sendContext: {
        staffCode: getStaffCode(),
        bearerToken: getBearerToken() ?? undefined,
      },
    });
  })
  .server(async ({ next, context }) => {
    const { assertStaffAccess } = await import("./staff-access.server");
    await assertStaffAccess(context.staffCode, context.bearerToken);
    return next();
  });
