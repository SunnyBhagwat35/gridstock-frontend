# Gridstock

Warehouse management for a 5×5 shuttle-served floor: a live floor map, pallet loading and unloading, shuttle status, an auditor dashboard and user administration. Three roles: **admin**, **auditor** (read-only) and **technician**.

[![Watch "One shift at Warehouse 01", the 78-second story of Gridstock](public/promo/poster.jpg)](https://gridstock-ui-mql0.onrender.com//promo/gridstock-story.mp4)

**▶ [Watch the 78-second story](https://gridstock-ui-mql0.onrender.com//promo/gridstock-story.mp4)**: one shift at Warehouse 01, told in pen and watercolour, with voiceover. [Subtitles (.srt)](public/promo/gridstock-story.en.srt)

## Gridstock in one shift

*Warehouse 01 · Monday · 6:40 a.m.* Twenty-four slots, one shuttle, and a truck backing up to the transfer point.

**01 · The delivery.** Priya, a technician, scans a pallet and picks a free slot on her tablet. The load form checks every field before it's sent, and only offers slots that are actually free. A1, the transfer point, is never offered. One tap, and the shuttle carries P-1010 down the aisle to C3. → *Load dialog, validation, shuttle transfer.*

**02 · The floor, live.** Upstairs, nobody refreshes anything. Every open screen polls the floor every 3 seconds, so C3 turns red everywhere within seconds. → *Live map, cross-session sync, the "Live · just now" indicator.*

**03 · The near miss, 10:00.** Two people tap the same empty slot at the same moment. The database allows only one pallet per slot, so one load wins and the other gets a calm "C4 was just filled, pick another". Nothing is ever booked twice. → *Transactions, row locks, unique constraints, clear 409 messages.*

**04 · The audit, 11:00.** Arjun, an auditor, reads the 7-day occupancy chart, finds the oldest pallet, and checks the activity log. He can look at everything and change nothing, and the API enforces that, not just the UI. → *Auditor dashboard, read-only role.*

**05 · The handover, 6 p.m.** A temporary worker's contract ends. Maya, an admin, removes their access, and their open session ends on the spot. → *User administration, token revocation.*

*Night.* One floor. Three roles. Every pallet, live.

- **UI** (this repository): React 18 + TypeScript + Vite, shadcn/ui components on Radix, Tailwind, TanStack Query, Playwright.
- **API**: Django 5.1 + Django REST Framework, in a separate repository. Setup, endpoints and environment variables: [API `README.md`](https://github.com/SunnyBhagwat35/gridstock-backend#readme).
- Design and decisions: [`DESIGN.md`](DESIGN.md). How AI was used and checked: [`AI_USAGE.md`](AI_USAGE.md).

| | Link |
|---|---|
| UI repository | https://github.com/SunnyBhagwat35/gridstock-frontend |
| API repository | https://github.com/SunnyBhagwat35/gridstock-backend |
| Hosted UI | https://gridstock-ui-mql0.onrender.com/ |
| Browser sign-in | https://gridstock-ui-mql0.onrender.com//login |
| Hosted API | https://gridstock-api-sxsi.onrender.com (readiness: `/health/`) |

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Hosted passwords are not published here.

## What it does

| Area | Everyone | Technician | Auditor | Admin |
|---|---|---|---|---|
| Floor map, pallet details, shuttle status | ✓ | ✓ | ✓ | ✓ |
| Load and unload pallets | | ✓ | | ✓ |
| Dashboard (counts, 7-day chart, stock age, pallet list, activity) | | | ✓ | ✓ |
| Users (create, change role, reset password, remove or restore access) | | | | ✓ |

Every rule is enforced by the API. The UI hides what a role can't use, and a direct URL to a page you can't open shows a "no access" screen.

Highlights:
- **Live map:** polls every 3 s. Slots whose occupant changed in another session flash, and the header shows "Live · Ns ago", or "Reconnecting…" when polls fail.
- **Status not by colour alone:** free and occupied slots differ by colour, icon, hatching and text. A1 is marked with hazard stripes.
- **Command palette** (`Ctrl/⌘+K`): search pallets, barcodes and slots, and run actions.
- **Shortcuts:** arrow keys move between slots, `/` jumps to the find box (it also accepts a barcode scanner), `L` loads, `U` unloads (with confirmation), `Esc` clears the selection.
- **Undo** after a load and **Put back** after an unload, offered in the notice that follows.
- **Status / stock-age toggle** on the map.
- **Dark mode.** The layout works on phones and desktops: on phones, the slot details open in a bottom sheet.

## Requirements

- **Node.js 20+** (tested with 24.19.0) and npm.
- The API running (see its README; Python 3.12).

## Run locally

```bash
npm install
# Point the UI at the API (any of these; VITE_API_BASE_URL wins)
export VITE_API_BASE_URL=http://127.0.0.1:8000
npm start                       # honours HOST and PORT (default 127.0.0.1:5173)
```

Start the API first, with its CORS setting allowing this UI's origin:

```bash
# in the API repository
python manage.py migrate --noinput
python manage.py seed_demo      # reads EVAL_* for the demo accounts; idempotent
python manage.py runserver 127.0.0.1:8000 --noreload
```

Other scripts: `npm run build` (typecheck and production build to `dist/`), `npm run preview`, `npm run typecheck`, `npm run lint`.

### Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` / `REACT_APP_API_BASE_URL` / `API_BASE_URL` | build, dev server, tests | API base URL (first one set wins; default `http://127.0.0.1:8000`). Read at build time. |
| `HOST`, `PORT` | dev server | Default `127.0.0.1`, `5173`. |
| `UI_BASE_URL` / `BASE_URL` | Playwright | UI under test (default `http://127.0.0.1:5173`). |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | JSON report path (default `test-results/results.json`). |
| `EVAL_ADMIN_USERNAME` / `_PASSWORD`, `EVAL_AUDITOR_*`, `EVAL_TECHNICIAN_*` | Playwright | Demo credentials. The tests never embed passwords. |

`.env.example` lists them all with placeholders.

## Tests

End-to-end tests with Playwright (Chromium), run against the **running** UI and API. There's no `webServer` block, so the evaluator's servers are used.

```bash
npx playwright install chromium   # once
npm test                          # list reporter + full JSON report
```

| Spec | What it checks |
|---|---|
| `auth-and-roles` | A wrong password is refused. Signed-out users are redirected. The technician gets the map with load controls but no dashboard or users. The auditor lands on the dashboard and gets no load or unload controls. The **API** returns 403/401 for the same requests. Sign-out ends the session. |
| `stock` | Load through the dialog into a chosen slot, then check the cell, the count and the details. Unload with confirmation frees the slot. Every invalid field gets its message, and A1 and occupied slots are never offered. The server refuses a duplicate pallet number. Two simultaneous loads into one slot give exactly one 201 and one 409. |
| `sync-dashboard-admin` | A load made in another session appears on the map **within 5 s**. Dashboard figures match the API, with 7 history bars and the last one live. The shuttle page shows the stored values. The admin creates a technician, and removing access ends their open session and blocks sign-in. |

Data: the tests use the seeded demo accounts. They create uniquely numbered pallets and unload them in `finally` blocks, so the suite can be repeated. The admin test leaves one deactivated `pw.tech.*` account per run.

**recorded run:** `14 passed`, 0 failed, 0 skipped on 1 December 2026 (WSL Ubuntu, Node 24.21, Playwright 1.49.1 with Chromium, local API on SQLite). The full JSON report is committed at [`docs/playwright-results.json`](docs/playwright-results.json).

The API has its own suite: `python manage.py test` (28 tests).

## Hosted deployment

Both services run on Render's free tier from the `render.yaml` blueprint in each repository. No payment card is involved.

| | UI | API |
|---|---|---|
| Render service | Static site, no sleep | Python web service plus free Postgres |
| Build | `npm ci && npm run build`, with `VITE_API_BASE_URL` set to the API | `pip install -r requirements.txt && collectstatic` |
| Start | served from `dist/` with an SPA rewrite to `index.html` | `migrate`, then `seed_demo`, then `gunicorn` |
| Secrets (dashboard only) | – | `EVAL_*_PASSWORD`, `CORS_ALLOWED_ORIGINS`; `DJANGO_SECRET_KEY` is generated |

Differences from local: Postgres instead of SQLite, with row locks for concurrency. HTTPS is enforced with HSTS, and the demo accounts are re-synced from the dashboard values on every deploy.

## Known limitations

- **Cold starts:** the free API instance sleeps after about 15 minutes without traffic. The first request after that takes roughly 30–60 s, and meanwhile the UI shows "Reconnecting…" or a slow sign-in. Later requests are fast.
- **Database expiry:** Render's free Postgres expires 30 days after creation, which is after the required 14-day demo window. The source and the reproducible seed are unaffected.
- **Polling, not push:** a 3 s interval meets the 5 s requirement without WebSockets. A hidden tab pauses polling and refreshes when it's shown again.
- **One token per user:** signing out ends that user's sessions on every device. The token sits in `sessionStorage` (per tab), so XSS on this origin could read it. The UI renders no untrusted HTML. See DESIGN.md.
- **Shuttle:** status and battery are displayed from the database only. Editing and simulation are out of scope, as the brief allows.
- **History:** the seeded history covers the six days before seeding and moves with the calendar after that.
- **Tests:** they share the database, so they run one at a time (`workers: 1`).

## Project layout

```
src/
  auth/            sign-in state, role table (mirrors the API)
  components/ui/   shadcn/ui components (button, card, dialog, form, table, …)
  components/layout/  shell, sidebar, command palette, page header
  features/        map (grid, details, load dialog, stock actions), dashboard, shuttle, users, auth
  lib/             API client, types, queries (polling), helpers
public/film/       sign-in background loop (made in code; see DESIGN.md)
tests/             Playwright specs and helpers
```

## Credits

Third-party work used in the two repositories, each under its own licence:

- **UI components:** `src/components/ui/` is adapted from [shadcn/ui](https://ui.shadcn.com) (MIT), built on [Radix UI](https://www.radix-ui.com) primitives (MIT).
- **Libraries:**
  - UI: React, Vite, Tailwind CSS, TanStack Query, React Router, cmdk, sonner, lucide-react and Playwright. The full list is in `package.json`.
  - API: Django, Django REST Framework, django-cors-headers, dj-database-url, WhiteNoise, gunicorn and psycopg. The full list is in the API's `requirements.txt`.
- **Fonts:** Barlow Condensed, IBM Plex Sans and IBM Plex Mono, served by Google Fonts under the SIL Open Font License.
- **Media:**
  - The sign-in loop and the promo film were rendered with the Lemo-Opuscar code-to-video library.
  - The voiceover uses the Kokoro text-to-speech model (Apache-2.0).
  - The score is built on CC0 (public-domain) samples.

How the application code, tests and documentation were produced is described in [`AI_USAGE.md`](AI_USAGE.md).
