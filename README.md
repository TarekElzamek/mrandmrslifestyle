# mrandmrslifestyle
## Brand fonts (standard for every page)
- **Headings & gold accent words:** DM Serif Display (regular + italic, one weight only — never set it bold)
- **Body text, menus, buttons, forms:** DM Sans (300–700)
- Both load from one Google Fonts link on every page; shared rules live in `site.css`.
- **Arabic pages (/ar/):** Tajawal (DM fonts have no Arabic letters)

## The Pilates Room client app (`/pilates-room/app.html`)
- Same app code as the workout tracker (`tracker/app.js`), switched to The Pilates Room by `window.TK_BRAND` in the page: Chloe's WhatsApp, studio copy, Pilates exercise library (`pilates-room/app/exercises.js`, Reformer moves logged as springs × reps), The Chloe Method journey card, no Tarek videos.
- Styles: `pilates-room/app/app.css` is GENERATED from `tracker/app.css` by `python3 _tools/build-tpr-app-css.py` (cream & espresso, Cinzel + Montserrat). Edit `pilates-room/app/extra.css` for Pilates-only styling, then re-run the script. Re-run it after any change to `tracker/app.css`.
- Database: `pilates-room/app-setup.sql` (also at the end of `tracker/schema.sql`). Adds `profiles.studio`: clients who sign in through the Pilates app are tagged `tpr`, and Chloe's coach view lists only them. `tpr_journey()` reads her session count from the check-in / rewards card by matching email.

## Workout tracker (`/workout-tracker.html`)
- App code lives in `tracker/` (`app.js`, `app.css`, `exercises.js`, manifest + icons). Database: Supabase project "workout tracker" (Seoul).
- Sign-in: Google (Supabase Auth). Each user gets a row in `profiles` automatically.
- Security: row-level security on every table. Clients see only their own data; `profiles.role = 'coach'` sees and manages all clients. Full setup in `tracker/schema.sql`.
- Make someone a coach (Supabase SQL editor): `update public.profiles set role = 'coach' where email = 'their@gmail.com';`
- Progress photos are in the private `progress-photos` storage bucket, one folder per user. Cardio machine-screen photos go in `<user id>/cardio/` and are linked from the workout (`exercises[].photo`).
- Quick cardio: "Log cardio" on Today (or the home-screen shortcut `?log=cardio`) saves a cardio session with a photo in one screen, no workout needed.
- Free Supabase projects pause after 7 days with no activity; resume from the Supabase dashboard if the tracker stops loading.
