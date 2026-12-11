import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  classifyCallToolError,
  ConnectorType,
  GoogleCalendarTools,
  isConnectorPending,
  isLoginRequired,
} from "@/lib/app-data";
import {
  extractCalendars,
  extractEventList,
  mapPracticeEvents,
  PRACTICE_CALENDAR_NAME,
  type RawCalendarEvent,
} from "./calendar-map";
import { fetchWindows } from "./dates";
import { STAFF_CODE_REQUIRED, staffAccessMiddleware } from "./staff-access";
import type { Appointment, CalendarInfo, RosterDay, VetId } from "./types";

export type CalendarLoadResult =
  | {
      ok: true;
      pending?: false;
      calendars: CalendarInfo[];
      calendarId: string;
      calendarName: string;
      appointments: Appointment[];
      roster: RosterDay[];
      skipped: number;
      doctorOff: Array<{ date: string; vetId: VetId }>;
    }
  | {
      ok: false;
      pending?: boolean;
      loginRequired?: boolean;
      loginUrl?: string;
      /** The staff access code is missing or wrong (see `staff-access.ts`). */
      needsStaffCode?: boolean;
      errorKind?: string;
      errorMessage: string;
      calendars?: CalendarInfo[];
    };

function failFrom(
  listed: {
    loginUrl?: string;
    errorMessage?: string;
  } & Parameters<typeof classifyCallToolError>[0],
  calendars?: CalendarInfo[],
): CalendarLoadResult {
  const classified = classifyCallToolError(listed);
  return {
    ok: false,
    pending: isConnectorPending(listed) || undefined,
    loginRequired: isLoginRequired(listed) || undefined,
    loginUrl: listed.loginUrl,
    errorKind: classified?.kind,
    errorMessage: classified?.message ?? listed.errorMessage ?? "Could not read the calendar.",
    calendars,
  };
}

export const loadPracticeCalendar = createServerFn({ method: "POST" })
  // Appointments carry client names, barns and notes: staff only.
  .middleware([staffAccessMiddleware])
  .validator(
    z.object({
      calendarId: z.string().optional(),
      timeMin: z.string(),
      timeMax: z.string(),
    }),
  )
  .handler(async ({ data }): Promise<CalendarLoadResult> => {
    const { practiceCalendarId } = await import("./calendar-config.server");
    const practiceId = practiceCalendarId();
    try {
      const { callTool } = await import("@/lib/app-data/client.server");
      const opts = { connectorType: ConnectorType.GoogleCalendar };

      const listed = await callTool(
        GoogleCalendarTools.listCalendars,
        { max_results: 100 },
        opts,
      );
      if (!listed.ok) {
        const pub = await loadPublicAppointments(data.timeMin, data.timeMax);
        if (pub) return pub;
        return failFrom(listed);
      }

      const calendars = extractCalendars(listed.data);
      const preferred =
        (data.calendarId && calendars.some((c) => c.id === data.calendarId)
          ? data.calendarId
          : "") ||
        (practiceId ? calendars.find((c) => c.id === practiceId)?.id : undefined) ||
        calendars.find((c) => /appointment/i.test(c.name))?.id ||
        calendars.find((c) => c.primary)?.id ||
        calendars[0]?.id;

      if (!preferred) {
        return { ok: false, errorMessage: "No calendars found on this Google account.", calendars };
      }

      const windows = fetchWindows(data.timeMin, data.timeMax);
      const searches = await Promise.all(
        windows.map((window) =>
          callTool(
            GoogleCalendarTools.search,
            {
              calendar_id: preferred,
              time_min: window.timeMin,
              time_max: window.timeMax,
              max_results: 100,
            },
            opts,
          ),
        ),
      );

      const failed = searches.find((s) => !s.ok);
      if (failed) {
        const pub = await loadPublicAppointments(data.timeMin, data.timeMax);
        if (pub) return pub;
        return failFrom(failed, calendars);
      }

      const events: RawCalendarEvent[] = [];
      for (const result of searches) {
        events.push(...extractEventList(result.data));
      }

      const mapped = mapPracticeEvents(events);
      const calendarName =
        calendars.find((c) => c.id === preferred)?.name || PRACTICE_CALENDAR_NAME;

      return {
        ok: true,
        calendars,
        calendarId: preferred,
        calendarName,
        appointments: mapped.appointments,
        roster: mapped.roster,
        skipped: mapped.skipped,
        doctorOff: mapped.doctorOff,
      };
    } catch (error) {
      const pub = await loadPublicAppointments(data.timeMin, data.timeMax);
      if (pub) return pub;
      return {
        ok: false,
        errorMessage:
          error instanceof Error ? error.message : "Could not read the calendar.",
      };
    }
  });

export function staffCodeRequiredResult(): CalendarLoadResult {
  return {
    ok: false,
    needsStaffCode: true,
    errorKind: STAFF_CODE_REQUIRED,
    errorMessage: "Enter the staff code to load the Appointments calendar.",
  };
}

function finishPublic(calendarId: string, events: RawCalendarEvent[]): CalendarLoadResult {
  const mapped = mapPracticeEvents(events);
  return {
    ok: true,
    calendars: [{ id: calendarId, name: PRACTICE_CALENDAR_NAME, primary: false }],
    calendarId,
    calendarName: PRACTICE_CALENDAR_NAME,
    appointments: mapped.appointments,
    roster: mapped.roster,
    skipped: mapped.skipped,
    doctorOff: mapped.doctorOff,
  };
}

async function loadPublicAppointments(
  timeMin: string,
  timeMax: string,
): Promise<CalendarLoadResult | null> {
  try {
    // Server-only settings (Netlify env vars), never shipped to the browser.
    const { calendarApiKey, practiceCalendarId } = await import("./calendar-config.server");
    const calendarId = practiceCalendarId();
    const key = calendarApiKey();
    if (!calendarId || !key) return null;
    const windows = fetchWindows(timeMin, timeMax);
    const events: RawCalendarEvent[] = [];
    for (const window of windows) {
      const url = new URL(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      );
      url.searchParams.set("singleEvents", "true");
      url.searchParams.set("orderBy", "startTime");
      url.searchParams.set("maxResults", "250");
      url.searchParams.set("timeMin", window.timeMin);
      url.searchParams.set("timeMax", window.timeMax);
      url.searchParams.set("key", key);
      const res = await fetch(url);
      if (!res.ok) return events.length ? finishPublic(calendarId, events) : null;
      const json: unknown = await res.json();
      events.push(...extractEventList(json));
    }
    return finishPublic(calendarId, events);
  } catch {
    return null;
  }
}