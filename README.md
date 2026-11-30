# Shred

[![CI](https://github.com/Selimcc/Shred/actions/workflows/ci.yml/badge.svg)](https://github.com/Selimcc/Shred/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A training and nutrition companion that installs on the phone like a native app: today's workout with load tracking, meals logged in one tap or from a photo, a Duolingo-style daily streak, push reminders and an AI coach that knows your program.

**[Try the live demo](https://selimcc.github.io/Shred/)**: sample data, simulated AI. Open it on a phone for the real feel. The interface follows the phone's language: French, English, Spanish, Portuguese, German or Italian.

![Today, workout, nutrition and progress screens](docs/screenshots/overview.png)

![Club: feed of members' sessions, sharing with @tags, comments, and the Strava connection](docs/screenshots/club.png)

![Endurance: session intensity profile, block logging, weekly load by sport and a triathlon plan preview](docs/screenshots/endurance.png)

## Highlights

- **Local-first PWA.** Everything runs on the phone and works offline at the gym. The network is only needed for the AI and the reminders. No App Store, no Play Store.
- **End-to-end encrypted backup.** The password never leaves the device: PBKDF2-SHA256 (600k iterations) then HKDF derive a login key and a data key. The server stores a salted HMAC of the login key and an AES-GCM blob it cannot read. When two devices diverge, the backups are merged day by day (sets, meals, habits, weigh-ins, health) instead of one overwriting the other.
- **Web Push written from scratch.** VAPID signing and `aes128gcm` payload encryption on WebCrypto, with no dependency, tested against the reference implementation. A Cloudflare cron checks every 15 minutes and stays silent once the day is complete.
- **Shred inside your own Claude.** A remote MCP server with OAuth 2.1 (PKCE, dynamic registration and client ID metadata documents): members add Shred as a connector in Claude and talk to it with their own subscription, no API key. Read-only tools reuse the app's code (today's session with suggested loads, history search, lift history, journal, month recap), two of them render interactive cards in the conversation (MCP Apps). The backup key handed over at consent is stored wrapped by the access token, so nothing is readable at rest.
- **AI coach with local retrieval.** The history is split into documents (days, weeks, per-exercise history, weight, profile) and indexed on the phone with BM25, recency and gym synonyms. Only the relevant snippets go to the model, which keeps answers grounded and token costs low.
- **Program generator.** Splits built from the target physique, priorities, available days, session length and the equipment of your gym, with weekly volume per muscle and a preview before applying.
- **A club.** Members share a session with photos, tag each other with @, send sparks (each one earns the author 5 XP), comment and follow one another; notifications arrive in the app and as push. One Durable Object holds the feed, KV holds the photos.
- **Strava and Apple Health without Shortcuts.** Strava activities are imported over OAuth and tick off the matching session; the iPhone app (Capacitor) reads HealthKit directly, Apple Watch workouts included.
- **Endurance plans.** Running, swimming, cycling and triathlon (sprint to Ironman), dated to race day or as renewable 8-week blocks: every week has its own sessions, intensities from your own paces, CSS or FTP, recovery weeks and a taper. Hyrox and combat sports get 8-week blocks too: stations and run-station combos for Hyrox, rounds, aerobic engine, intervals and sprints that change every week for combat.
- **Any sport, any program.** A member on push/pull/legs who swam, ran or played football logs it in a few taps; it counts in the stats and can stand in for the day's session.
- **Six languages, detected from the phone.** French, English, Spanish, Portuguese, German and Italian, taken from the phone's preferred languages (English for any other) or chosen in Settings. The French text is the key, so nothing is lost when a string changes; plurals go through `Intl.PluralRules`, dates, numbers, lists and percentages through `Intl`, and the dictionary of the language is a separate chunk loaded before the screens. Push notifications, emails, Strava pages and server errors follow each member's language. The test suite fails on a missing key, a stale one or a placeholder that does not match.
- **One-command deploy** to Cloudflare's free tier, about 20 active users before needing the $5 plan.
- **1,000+ test assertions** (encryption, reminders over simulated days, meal reminders, food search, auth, retrieval, streak rules, generator, endurance plans, club, challenges with stakes over a simulated clock, Strava OAuth, activity import and hand-logged activities, Hyrox and combat blocks, backup merge, deload, exercise variety blocks and catch-up, health parsing, prompt injection, readiness, muscle recovery, workout mode, warm-ups in three lengths for every session of every plan, monthly recap, weekly leaderboard, Claude connector (OAuth, MCP, key at rest), seasonal calendar, holiday scenes, animation names) plus strict TypeScript on both front and back.
- **Continuous deployment.** Every push is type-checked, tested and built; a green push to `main` is deployed to Cloudflare and smoke-tested.

## Features

| | |
| --- | --- |
| **Workout** | A warm-up before every session in three lengths (quick by default, 2 to 3 minutes: one mobility move, one activation move and the ramp-up sets; normal; full for a heavy day or a cold morning), built from what it trains (pulse raiser on the right machine, mobility and activation for the muscles used, ramp-up sets on the first lift; leg swings, drills and strides before a run, dry-land shoulders before a swim, rope and shadow before combat), guided move by move in workout mode with timers, or skipped. Today's session, sets with load and reps, suggested next load (a starting load for an exercise never done, from your bodyweight and your level on other lifts; reps before weight on small muscles), what lifters of your weight lift on each exercise from level E to A, exercises chosen from the research (overhead triceps extension, seated leg curl, standing calf raise first), swap/skip/add exercises (broken machines are swapped for a week), 30 or 45 min express mode, rest-timer notification on a locked phone (Durable Object alarm), automatic deload week every 6 to 8 weeks, isolation exercises that switch to another variation every 4-week block (compound lifts stay, to track progress), a catch-up exercise when a muscle planned this week was missed, ~110 exercises with demos. Full-screen workout mode: one set at a time with big steppers, « record from N reps » when one is within reach, a large rest ring with beeps, countdown or stopwatch for holds and rounds, screen kept on |
| **Seasons** | Halloween, Christmas, New Year, Valentine's Day and Easter themes that switch on by themselves on the calendar: colours across the whole app, a layered decor (moon, graveyard and bats; snowy pines, cabin, garland and snow; a lit city under fireworks; bokeh and hearts; flowery hills, petals and butterflies), richer on the day itself, a short scene once a day by Pulse's cast (Cupid shooting his arrow, Pulse as Santa in his sleigh dropping a gift, a pumpkin witch and her cat, a New Year party with fireworks and the year, a bunny whose egg hatches a chick), replayable from Today, Pulse in costume with its own lines, and a preview in Settings |
| **Recovery** | Daily readiness score from HRV, sleep, resting heart rate and training load (acute against chronic), and your muscles in 3D (plain WebGL, a mesh built from about a hundred anatomical shapes): turn the figure with a finger, see the sets each muscle got this week or how recovered it is, tap one for its numbers |
| **Endurance** | Easy, long, progressive and recovery runs, intervals, hills, fartlek and tempo; swim drills (catch-up, fist, side kick, sculling), kick and pull sets, CSS threshold sets, sprints, open water; endurance, long, sweet spot, threshold, VO2 max, cadence and force rides; bike-to-run bricks and transitions; sport-specific strength (runner, swimmer, cyclist, triathlete). Each session shows an intensity profile (zones 1 to 5) that lights up as you go; distance and time are logged per block |
| **Nutrition** | Meal reminders at breakfast, lunch and dinner, only when that meal is missing, opening straight on photo, barcode or search; food search with 400 basic foods from the ANSES Ciqual 2025 table, offline and in six languages (an onion, half an onion or a quarter, cherry tomatoes by the piece or the punnet, a clove of garlic, drinks in ml, oil by the spoon, a mug of coffee with milk) and Open Food Facts products (drinks detected from the package and counted in ml, serving and whole-pack measures) through two search engines in relay, from the server or straight from the phone, with past searches kept on the phone for when Open Food Facts is down; calorie and macro targets (Mifflin-St Jeor), barcode scanner (Open Food Facts, native BarcodeDetector or ZXing on iPhone; 1×, 2×, 3× zoom and pinch, torch when available, check digit verified and two matching reads required, sharpening for slightly blurred codes), meal photo analysis, weekly meal plan with batch cooking and a shopping list, dish suggestions for the remaining macros |
| **Streak** | Daily goal (half of the session, a started cardio session or 30 min at the gym is enough; rest days only need meals), streak freezes, flame tiers, XP, an original mascot and celebration animations (SVG/CSS, respects reduced motion) |
| **Progress** | Monthly recap as Wrapped-style story screens, each in its own colour (sessions on a calendar that lights up, tonnage drawn as elephants or trucks, heaviest session, records, exercise of the month week by week, favourite day, weight curve against the goal, trophies, then a profile of the month revealed on a card) with a shareable 1080 × 1920 card, rolling counters with motion blur, weekly training time stacked by sport with tooltips, distance tiles with 8-week sparklines (rolling 7 days), estimated 1RM curve per lift with records marked, interactive Apple Health cards, weight trend, waist, weekly physique photos compared side by side, strength profile, volume per muscle, your estimated body in 3D (body fat from waist and height with the RFM formula, otherwise from BMI corrected by your lifts; muscles from your strength levels; compared with 4 to 12 weeks earlier) |
| **Club** | Feed of members' sessions (whole club or people you follow), session card with stats, intensity profile and records, up to 4 photos, @mentions with autocomplete, sparks (+5 XP for the author), comments, per-post visibility (club, followers, only me), profile photo with crop, follow, challenges (a session within 24 h, 48 h or 7 days) staked with plates earned by keeping the streak: met in time, the stake goes to the challenged member (+20 XP); missed, it goes back and the member wears the « Nulos » dunce cap for 24 h, with a forfeit to do and one free rematch, notifications with push for mentions, comments and challenges, weekly leaderboard (sessions, tonnage, each person's training days, how far you are from the person ahead) |
| **Coach** | Chat that knows your program, your day and your history; or Shred as a connector in the user's own Claude (MCP, OAuth, read-only, no API key, interactive cards for today's session and the month recap); weekly report with one-tap adjustments; strength profile graded A to E per muscle group |
| **Plans** | 5K, 10K, half, marathon, triathlon (S, M, 70.3, Ironman), 1,500 m and 5 km open-water swims, 100 and 160 km sportives and Hyrox, dated to race day; or an 8-week block that Pulse renews one notch harder, for Hyrox and combat sports too (rounds, aerobic engine, intervals and sprints, lighter weeks 4 and 8) |
| **Integrations** | Strava (OAuth, activities imported and matched to the day's session, see [docs/STRAVA.md](docs/STRAVA.md)); iPhone app reading Apple Health directly ([docs/IOS.md](docs/IOS.md)); or, in the web app, Apple Health through iOS Shortcuts: steps, energy, sleep, resting heart rate, HRV, exercise minutes, distance (sleep and HRV suggest the day's readiness), gym check-ins, weekly report by email (Resend) |
| **Accounts** | Invite-only, multiple users per server, admin page and CLI, opt-in public profiles |
| **Languages** | French, English, Spanish, Portuguese, German, Italian; automatic from the phone or set in Settings, Language; workouts, meals and program names stay as the member wrote them |
| **Look** | Taken from the gym: a black rubber floor, chalk for text, and bumper-plate colours as flat blocks that mean something (red for lifting, blue for endurance, green for rest and what is done, yellow for the streak); one variable typeface, Bricolage Grotesque; no glass or glow. Pulse, the mascot, is a small plate with a face |

## Architecture

```
Phone (installed PWA)                 Cloudflare Workers (free tier)             Anthropic API
┌────────────────────────┐  HTTPS   ┌──────────────────────────────┐  HTTPS   ┌─────────────┐
│ React + service worker │ ───────► │ /api/*  + static app          │ ───────► │ vision,     │
│ data: localStorage     │ ◄─────── │ KV: accounts, encrypted       │          │ coach       │
│ local BM25 retrieval   │          │     backups, reminders, health│          └─────────────┘
│ photos: IndexedDB      │   push   │ cron every 15 min             │
└────────────────────────┘ ◄─────── └──────────────────────────────┘
```

A single Worker serves the app and the API on the same origin, so there is no CORS. The training program is data (`shared/`), shared by the front and the Worker; the code only interprets it. More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); security review in [docs/SECURITY.md](docs/SECURITY.md).

**Stack:** React 19, TypeScript, Vite, Cloudflare Workers + KV + Cron Triggers, Web Push, WebCrypto, Anthropic API (vision and chat).

## Run it locally

Requires Node 20+.

```bash
npm install
cp .dev.vars.example .dev.vars     # MOCK_AI=1: simulated AI, no API key needed
npm run vapid                      # paste both keys into .dev.vars
npm run build && npm run dev:api   # app + API on http://localhost:8787
```

Create the first account by opening `http://localhost:8787/?invite=<ADMIN_CODE from .dev.vars>`.

For front-end work with hot reload, run `npm run dev:api` and `npm run dev` side by side, then open `http://localhost:5173`.

The demo build (`npm run build:demo`) is a single HTML file with sample data and a fake API, the same one deployed as the live demo.

## Deploy

```bash
npm install
npm run setup
```

The script logs into Cloudflare, creates the KV namespace, asks for the VAPID contact email and the API key, generates the VAPID keys and an admin code, builds and deploys, then prints the URL and a QR code that opens the app with the admin code filled in. It can be re-run safely; secrets are kept in `.shred-secrets.json` (git-ignored).

On iPhone, add the app to the home screen from Safari and open it from the icon before enabling reminders: web push on iOS only works for installed apps (iOS 16.4+).

### Continuous deployment

The Worker is connected to this repository with Cloudflare Workers Builds (Workers & Pages > shred > Settings > Builds): every push to `main` is built with `npm run build` and deployed with `npx wrangler deploy`, with no token stored in GitHub. The Worker must keep the name `shred`, as in `wrangler.jsonc`.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request: `npm ci`, typecheck, the test suites, the production and demo builds, and a `wrangler deploy --dry-run` of the Worker. After a push to `main`, the `live` job waits until `/api/version` reports the new version (the address comes from the `APP_URL` repository variable, `https://shred.shredded.workers.dev` by default).

Worker secrets (`ANTHROPIC_API_KEY`, VAPID keys, `ADMIN_CODE`) stay on Cloudflare (`npm run setup`, or Settings > Variables and Secrets) and are kept from one deployment to the next.

**Cost:** Cloudflare's free tier covers about 20 active users. A meal photo analysis costs under one cent and a coach message a fraction of a cent. `DAILY_AI_LIMIT` and `GUEST_AI_LIMIT` cap AI requests per day.

## Tests

```bash
npm test           # barcode reading, food search, search relay, basic foods and portions, estimated body and 3D shape, starting loads, push encryption, VAPID, reminders, health, auth, encrypted backup and merge, retrieval, streak, coaching, generator, deload, rest timer, endurance, club, Strava, activity import
npm run typecheck  # front and Worker
```

The reminder tests simulate the cron over several days, send real encrypted notifications to a fake device and check that they decrypt, that there are no duplicates, that nothing is sent once the day is complete and that expired subscriptions are removed.

## Project layout

```
shared/        program model, exercise library, templates, generator, athlete needs, race and endurance plans, effort model, meals
src/screens/   Today, Workout, Food, Club, Coach, Progress, Settings, connections, program editor and builder, onboarding
src/lib/       store and migrations, streak/XP logic, crypto, backup, retrieval, coaching, reports
src/components UI kit, charts, mascot and celebrations
worker/        API routes, auth, Web Push, reminders, AI calls, Apple Health, club, Strava, profiles, email report, Claude connector (OAuth + MCP, cards)
ios/           Capacitor iOS shell (HealthKit), built from dist-native
scripts/       setup, admin CLI, VAPID key generation, test suites
```

## Credits

Exercise demo images come from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (public domain, Unlicense).

Typeface: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL Open Font License 1.1), bundled through Fontsource.

## License

[MIT](LICENSE) © 2026 Selim Jabnoun
