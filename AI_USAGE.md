# AI usage

## Tools

- **Claude Code** (Anthropic), in the Claude desktop app. The session ran on Claude Sonnet 5.5 and then Claude Opus 5.5. It did the planning, wrote the code, tests and documentation, and ran commands, the dev servers and the browser.
- **Plugins inside Claude Code:**
  - *taste-skill*: a design-review skill, used for alignment, tap-size and copy checks on the UI prototype.
  - *Lemo-Opuscar*: a code-to-video library, used to render the sign-in background loop with its Blueprint style.
- **Promo film** (`public/promo/`): the 78-second "One shift at Warehouse 01" was produced by the AI with the Lemo-Opuscar library.
  - **Picture:** drawn entirely in code from the app's real layout and seed data.
  - **Voiceover:** an offline Kokoro voice, with every line checked back through speech-to-text. Five lines were flagged, and one was rewritten because "a temp's" was heard as "attempts".
  - **Music:** an original score on CC0 samples.
  - **Review:** a contact-sheet review found layout collisions and one off-screen notice, which were fixed before the final render.
  - **Source:** kept outside the repos. **Credits:** see the Credits section of `README.md`.
- **A research subagent** in Claude Code, which searched public sources (dashboard design systems, warehouse and ops software, shadcn/cmdk documentation and ARIA patterns) for UI patterns. Only patterns were taken, no code or assets.

No other AI tools were used.

## What the AI did

| Task | AI's part | My part |
|---|---|---|
| Reading the brief | Summarised it and turned it into a checklist and a visual overview | Asked for the summary, decided to build it |
| UI prototype | Built a clickable single-file prototype, then redesigned it from the research | Asked for the shadcn style, judged it "not proper", asked for a stronger design |
| Sign-in loop | Proposed styles, flagged that Satellite Briefing needs real imagery of a real place, produced the Blueprint loop | Chose to take the recommendation |
| API | Designed the models, permissions, services, seed command and tests; wrote all API code | Approved the design and the commits |
| UI app | Wrote the React app from the prototype | Directed scope, reviewed the screens |
| Tests and docs | Wrote the Playwright suite, the API tests and these documents | Reviewed |
| Environment | Installed Python 3.12, ffmpeg and the GitHub CLI (winget, user scope), Node packages and Chromium for Playwright | Approved the installs and the project folder |
| Publishing | Created the public repos with `gh` and pushed, after I approved the GitHub device sign-in. Wrote the Render blueprints and checked the hosted services from outside | Created the Render services, entered the secret values, set CORS, tested the three sign-ins |

## How the output was checked

Everything below was run, not just read:

1. **API unit tests:** `python manage.py test`, 28 tests, all passing. They cover auth, role enforcement on every protected endpoint, validation, conflicts, the database-level race guard, user-admin safeguards, seed idempotency, and the exact 7-day history values.
2. **Evaluator dry run:**
   - a fresh SQLite file at `SQLITE_PATH`, then `migrate --noinput`, then `seed_demo` run twice (no duplicates the second time), then `runserver 127.0.0.1:<port> --noreload`
   - real HTTP calls against it: health without auth, login, the floor with 9 occupied, technician → dashboard 403, and a CORS preflight from the UI origin
3. **Type check and build:** `tsc -b` and `vite build` pass.
4. **Browser:** signed in and used the app against the live API, including the map, the load flow, the dashboard, the shuttle page and the phone layout. No console errors.
5. **Playwright:** 14 end-to-end tests against the running UI and API, run twice in a row against the same database. Both runs passed, with stock back at the seeded 9/24 afterwards.

## Concrete corrections

- **Race condition:** the first Playwright run failed. Two simultaneous loads into one slot returned **500 "database is locked"** instead of a 409. SQLite's default deferred transactions deadlock when two readers both try to upgrade to a write, and the busy timeout doesn't apply to that case. I fixed it with Django 5.1's `transaction_mode: "IMMEDIATE"`, plus a fallback that turns any remaining "locked" error into a retryable 409. The race test now passes. The API unit tests hadn't caught this because Django's test client runs requests one at a time.
- **Duplicate-number message:** the API repeated its full sentence as the field error. Fields now get short messages ("This pallet number is already in stock.").
- **Unsafe command blocked:** while dry-running the API, the AI wrote a cleanup command that would have killed **every** Python process on the machine. Claude Code's safety check blocked it, and it was redone so only the server process it had started was stopped, by matching its command line.
- **Prototype bugs found by looking at screenshots:**
  - a crooked card header caused by conflicting `flex-col` and `flex-row` classes
  - pallet numbers truncated at 1024 px
  - a floating button covering content
- **Sign-in loop:** these were found in rendered frames and fixed:
  - a label collision
  - a camera framing that showed bare table
  - a loop seam where the lifted drawing was still in frame on the last frame

## Remaining uncertainty

- **Hosted demo checks:** the hosted demo (Render, Postgres) was checked from outside:
  - health, 401 without a token, the generic login error, HTTP→HTTPS redirect, security headers
  - every UI route serving the app, the API URL baked into the build, and the CORS preflight from the UI origin
  - sign-in with all three demo accounts, which I did myself in the browser

  The AI did not handle the hosted passwords, and the Playwright suite has not been run against the hosted site.
- **Race behaviour** was tested with two simultaneous requests on SQLite, not under sustained load or against Postgres.
- **Accessibility** was checked by structure (roles, labels, focus, keyboard paths), not with a screen reader or an automated audit tool.
- **Responsibility:** I'm responsible for the submission, including the AI-generated code, and I'll review each part so I can explain and change it without AI assistance.
