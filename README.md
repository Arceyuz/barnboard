# Barnboard

**Open the app (tap this):** https://barnboard-wd.netlify.app

That is the working board. This GitHub page is only the source code.

Coverage, surgery days, and close-out for Dr. Weston Davis’s equine practice. Same extras as WD Crew Board: I am picker, Week / Day / Team & duties, duty checklists, surgery-day chips, and Fill from usual days. It can read the shared **Appointments** Google Calendar. It never writes back, and it never shows medical notes, phone numbers, or card numbers.

## Links

- **App:** https://barnboard-wd.netlify.app
- **Source:** https://github.com/Arceyuz/barnboard

Live Google Calendar pairing works inside Grok. The public site still has this week’s demo board (Tuesday Sep 15 is surgery: Jazzy kissing spine + Gally standing sx) so you can check duties without Grok.

## Calendar settings (Netlify environment variables)

The live calendar is staff only. Set these in Netlify → Site configuration → Environment variables, then redeploy:

- `BARNBOARD_ACCESS_CODE`: the staff code people type once on each phone to unlock the Appointments calendar
- `PRACTICE_CALENDAR_ID`: the Appointments calendar's ID
- `GOOGLE_CALENDAR_API_KEY`: a Google API key restricted to the Google Calendar API

None of these belong in the code. Without them the board still opens with the demo week.

## Pairing rules

- **Dr. Davis** always has Alejandro plus Kaycee, Alice, or Becca
- **Dr. Sidney** has one tech (Becca when she is free). Do not steal Becca for Weston when Sidney has appointments
- **Dr. Dooley** follows. She does not get a separate tech
- **Alejandro** also runs his own stops (vax, coggins, tech calls). If those overlap a doctor, the board flags it
- Stops auto-tag from Provider (WD/SC/MD), AA/Bring meds, and the barn after you tap it once. Google does not share event color.
- Kate is office only

## How to try it

1. Open https://barnboard-wd.netlify.app
2. Set **I am** → Alejandro
3. Stay on **Day** for Tuesday Sep 15 (Surgery)
4. Check **Sterile prep** and **Stage the surgery pack**
5. Open **Week** and switch **Day / Week / Month**. Week is stacked day cards. Month is a Mon–Sat grid. Tap a day to open duties.
6. Open **Team & duties** to edit workdays, trucks, and the duty library
7. Tap **Load my calendar** to pull live Appointments. Prev/next loads that range.
