/**
 * Practice calendar settings, read on the server only.
 *
 * These used to be hard-coded in the (public) repository. Set them in Netlify →
 * Site configuration → Environment variables:
 *  - PRACTICE_CALENDAR_ID     the Appointments calendar's ID
 *  - GOOGLE_CALENDAR_API_KEY  a Google API key restricted to the Calendar API
 * With either missing, the server simply does not use the API-key fallback.
 */
const read = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

export function practiceCalendarId(): string | undefined {
  return read("PRACTICE_CALENDAR_ID");
}

export function calendarApiKey(): string | undefined {
  return read("GOOGLE_CALENDAR_API_KEY");
}
