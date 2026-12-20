# Bunutan & Tournament Bracket

Public bunutan (number draw) and live tournament bracket for seven teams, managed by a single Super Admin. Built with React + Vite and Supabase (Auth, Postgres, Row Level Security, Realtime).

## How it works

- **Teams** open the site (or scan the QR code), pick their team name on `/draw`, and tap a **face-down card**. The server draws a random number for them and shows it only to that team. No account needed.
- **Everyone** can watch `/`: teams, bracket, status, and winners. It updates live. Numbers stay hidden until the admin locks the bunutan.
- **Super Admin** signs in at `/admin/login` and manages everything at `/admin`.

### Bracket format (7 teams)

| Match | Teams |
| --- | --- |
| Match 1 | #1 vs #2 |
| Match 2 | #3 vs #4 |
| Match 3 | #5 vs #6 |
| Semifinal 1 | Winner of Match 1 vs Winner of Match 2 |
| Semifinal 2 | Winner of Match 3 vs **#7 (bye)** |

The two semifinal winners are the official event winners. Nothing is decided automatically: the admin clicks **Select Winner** after each real match and the winner advances.

## Setup

1. Create a Supabase project.
2. In the SQL Editor, run `supabase/migrations/20261220000000_init.sql`.
3. **Disable public sign-ups:** Authentication > Sign In / Providers > turn off "Allow new users to sign up".
4. Create the Super Admin user: Authentication > Users > Add user (email + password).
5. Authorize that user as admin (private, SQL only):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
6. Copy `.env.example` to `.env` and fill in the project URL and anon key.
7. `npm install && npm run dev`

## Deploy on Vercel

1. Import the GitHub repo in Vercel (framework preset: Vite).
2. Add env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy. `vercel.json` rewrites all routes to the app so `/draw` and `/admin` work on refresh.

Never put the `service_role` key in this app or in Vercel's `VITE_` variables.

## Security model

All rules are enforced in the database, not the UI:

- RLS is enabled on every table. `admins` is an allowlist managed only via SQL.
- Public visitors can **read** teams, matches, and tournament state. They have no write access to any table.
- **The draw is blind and fair.** Teams never choose a number. `draw_number()` picks one at random from the numbers still left, on the server, and returns it only to the team that drew. Because #7 gets a bye into the semifinals, nobody can see or aim for it.
- **Numbers are secret at the database level.** They live in a separate `draws` table whose RLS policy only lets the Super Admin read them until the bunutan is locked (this also keeps them out of Realtime broadcasts). The public `teams` table only says *whether* a team has drawn.
- The only public write is the `draw_number()` function. It locks the tournament row so simultaneous draws are processed one at a time, and unique constraints reject duplicate numbers as a second safeguard.
- Match results, bracket generation, draw resets, and locking only happen through admin functions that check `is_admin()` server-side. Direct table writes to `matches` and `tournament` are denied for everyone.
- Admins can add, rename, and remove teams (until the bunutan is locked) but cannot set numbers directly.
- Editing an existing result requires explicit confirmation; changing it resets the next match so it can be replayed. Locked results cannot be edited.

## Notes

- Teams draw by selecting their own name, with no password. This matches the no-account requirement, but anyone with the link could draw for another team. The admin can reset a draw before the bunutan is locked.
- A team sees its own number once, right after drawing (it is also remembered on that device). If a team loses it, it appears for everyone when the bunutan is locked.
- The bunutan opens once all seven teams are registered.
