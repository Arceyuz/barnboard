import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CalendarDays, ClipboardList, Printer, RefreshCw, Users } from "lucide-react";
import { redirectToLoginIfRequired } from "@/lib/app-data";
import { isFramed } from "@/lib/app-data/login";
import { useRefetchWhenConnectorReady } from "@/lib/app-data/use-connector-readiness";
import { loadPracticeCalendar } from "@/lib/staffing/calendar.functions";
import { STAFF_CODE_REQUIRED, getStaffCode, setStaffCode } from "@/lib/staffing/staff-access";
import { signInForColors } from "@/lib/staffing/google-colors";
import { useStaffing, weekRange } from "@/lib/staffing/store";
import type { PersonId, ViewId } from "@/lib/staffing/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DayBoard } from "@/components/day-board";
import { DayCalendar } from "@/components/day-calendar";
import { WeekBoard } from "@/components/week-board";
import { TeamSetup } from "@/components/team-setup";
import { PrintHistory } from "@/components/print-history";
import { cn } from "@/lib/utils";

const VIEWS: { id: ViewId; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "day", label: "Day" },
  { id: "agenda", label: "Day calendar" },
  { id: "team", label: "Team & duties" },
  { id: "print", label: "Print history" },
];

async function pullCalendar(calendarId?: string) {
  const store = useStaffing.getState();
  store.setCalendarUi({
    calendarStatus: "loading",
    calendarMessage: "Reading the Appointments calendar\u2026",
  });
  try {
    const range = weekRange();
    const result = await loadPracticeCalendar({
      data: { ...range, calendarId: calendarId ?? (store.calendarId || undefined) },
    });
    if (result.ok) {
      store.applyGoogle(result);
      return result;
    }
    if (result.pending) {
      if (!isFramed()) {
        store.setCalendarUi({
          calendarStatus: "error",
          calendarMessage: "Showing this week\u2019s board. Tap Load my calendar to pull Appointments.",
          calendars: result.calendars ?? [],
        });
        return result;
      }
      store.setCalendarUi({
        calendarStatus: "pending",
        calendarMessage: result.errorMessage,
        calendars: result.calendars ?? [],
      });
      return result;
    }
    if (result.loginRequired) {
      redirectToLoginIfRequired({
        ok: false,
        data: null,
        loginRequired: true,
        loginUrl: result.loginUrl,
      });
      store.setCalendarUi({
        calendarStatus: "login",
        calendarMessage: result.errorMessage,
        loginUrl: result.loginUrl,
        calendars: result.calendars ?? [],
      });
      return result;
    }
    store.setCalendarUi({
      calendarStatus: "error",
      calendarMessage: result.errorMessage,
      calendars: result.calendars ?? [],
    });
    return result;
  } catch (error) {
    if (error instanceof Error && error.message.includes(STAFF_CODE_REQUIRED)) {
      store.setCalendarUi({
        calendarStatus: "code",
        calendarMessage: getStaffCode()
          ? "That staff code did not work. Enter it again to load Appointments."
          : "Enter the staff code to load the Appointments calendar.",
      });
      return undefined;
    }
    store.setCalendarUi({
      calendarStatus: "error",
      calendarMessage: "Could not reach Google Calendar. This week\u2019s board is still usable.",
    });
    return undefined;
  }
}

export function Barnboard() {
  const setHydrated = useStaffing((s) => s.setHydrated);
  const hydrated = useStaffing((s) => s.hydrated);
  const view = useStaffing((s) => s.view);
  const calendarStatus = useStaffing((s) => s.calendarStatus);
  const weekKey = useStaffing((s) => s.weekDates.join(","));
  const waiting = calendarStatus === "pending";

  const refetch = useCallback(() => pullCalendar(), []);
  const waitStatus = useRefetchWhenConnectorReady(waiting, refetch);

  useEffect(() => {
    void Promise.resolve(useStaffing.persist.rehydrate()).finally(() => {
      setHydrated();
    });
  }, [setHydrated]);

  useEffect(() => {
    if (!hydrated || !weekKey) return;
    void pullCalendar();
  }, [hydrated, weekKey]);

  useEffect(() => {
    if (waitStatus === "not_embedded") {
      useStaffing.getState().setCalendarUi({
        calendarStatus: "error",
        calendarMessage: "Showing this week\u2019s board. Tap Load my calendar to pull Appointments.",
      });
    } else if (waitStatus === "timed_out") {
      useStaffing.getState().setCalendarUi({
        calendarStatus: "error",
        calendarMessage: "Calendar is still connecting. Tap Load my calendar in a moment.",
      });
    }
  }, [waitStatus]);

  return (
    <div className="min-h-dvh bg-bg text-fg pb-8">
      <header className="border-b border-border bg-bg/90 px-4 pt-6 pb-4 backdrop-blur-sm sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-md bg-accent text-accent-fg">
              <CalendarDays className="size-5" />
            </span>
            <div>
              <h1 className="text-sm font-semibold tracking-[0.18em] uppercase text-fg">Barnboard</h1>
              <p className="text-xs text-muted">Coverage, surgery days, and close-out</p>
            </div>
          </div>
          <WhoAmI />
        </div>
        <div className="mx-auto mt-4 max-w-5xl">
          <CalendarBar />
        </div>
        <nav className="mx-auto mt-4 flex max-w-5xl flex-wrap gap-1 rounded-lg bg-surface p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => useStaffing.getState().setView(v.id)}
              className={cn(
                "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-2 text-sm",
                view === v.id ? "bg-surface-2 text-fg" : "text-muted",
              )}
            >
              {v.id === "week" && <CalendarDays className="size-4" />}
              {v.id === "day" && <ClipboardList className="size-4" />}
              {v.id === "agenda" && <CalendarClock className="size-4" />}
              {v.id === "team" && <Users className="size-4" />}
              {v.id === "print" && <Printer className="size-4" />}
              {v.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
        {view === "week" && <WeekBoard />}
        {view === "day" && <DayBoard />}
        {view === "agenda" && <DayCalendar />}
        {view === "team" && <TeamSetup />}
        {view === "print" && <PrintHistory />}
      </main>
    </div>
  );
}

function WhoAmI() {
  const me = useStaffing((s) => s.me);
  const staff = useStaffing((s) => s.staff);
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      I am
      <select
        className="min-h-11 min-w-40 rounded-md border border-border bg-surface px-3 text-sm text-fg"
        value={me ?? ""}
        onChange={(e) => useStaffing.getState().setMe((e.target.value || null) as PersonId | null)}
      >
        <option value="">Choose...</option>
        {staff.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function CalendarBar() {
  const source = useStaffing((s) => s.source);
  const status = useStaffing((s) => s.calendarStatus);
  const message = useStaffing((s) => s.calendarMessage);
  const name = useStaffing((s) => s.calendarName);
  const calendars = useStaffing((s) => s.calendars);
  const calendarId = useStaffing((s) => s.calendarId);
  const skipped = useStaffing((s) => s.skipped);
  const loginUrl = useStaffing((s) => s.loginUrl);
  const count = useStaffing((s) => s.appointments.length);
  const live = source === "google" && status === "live";
  const [colorNote, setColorNote] = useState("");
  const [code, setCode] = useState("");

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={live ? "ok" : status === "error" ? "danger" : "mute"}>
          {status === "loading" || status === "pending"
            ? "Connecting"
            : live
              ? `Live \u00b7 ${name}`
              : "This week"}
        </Badge>
        {live && (
          <span className="text-xs text-muted">
            {count} stops
            {skipped ? ` \u00b7 ${skipped} office/admin skipped` : ""}
          </span>
        )}
        {message && status !== "live" && <span className="text-xs text-muted">{message}</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          {status === "login" && loginUrl && (
            <Button size="sm" onClick={() => window.open(loginUrl, "_blank", "noopener")}>
              Continue with Grok
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setColorNote("Signing in\u2026");
              void signInForColors()
                .then((msg) => setColorNote(msg))
                .catch((err: Error) => setColorNote(err.message));
            }}
          >
            Colors
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void pullCalendar()}
            disabled={status === "loading" || status === "pending"}
          >
            <RefreshCw className="size-4" />
            {live ? "Refresh" : "Load my calendar"}
          </Button>
        </div>
      </div>
      {status === "code" && (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setStaffCode(code);
            setCode("");
            void pullCalendar();
          }}
        >
          <input
            type="password"
            autoComplete="current-password"
            aria-label="Staff code"
            placeholder="Staff code"
            className="min-h-11 w-full max-w-xs rounded-md border border-border bg-surface-2 px-3 text-sm text-fg"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Button size="sm" type="submit" disabled={!code.trim()}>
            Unlock calendar
          </Button>
        </form>
      )}
      {colorNote && <p className="mt-2 text-xs text-muted">{colorNote}</p>}
      {calendars.length > 1 && (
        <label className="mt-2 block text-xs text-muted">
          Calendar
          <select
            className="mt-1 min-h-11 w-full max-w-md rounded-md border border-border bg-surface-2 px-3 text-sm text-fg"
            value={calendarId}
            onChange={(e) => void pullCalendar(e.target.value)}
          >
            {calendars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="mt-2 text-xs text-subtle">
        Read-only. Medical notes, phones, and card numbers stay off this board.
      </p>
    </div>
  );
}
