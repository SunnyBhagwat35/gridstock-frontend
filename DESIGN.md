# Gridstock design

## 1. Interpretation of the brief

A small, real warehouse system rather than a mock: one 5×5 floor, one shuttle, three roles, persistent state and a live map. Where the brief leaves room, I chose the behaviour a warehouse operator would expect and made the server the single authority:

- **A1** is a transfer point, never storage. Loading means "palletise at A1, then the shuttle stores the pallet". Unloading returns the pallet to A1, where it leaves stock at once.
- **One pallet per storage location**, and a pallet number or barcode can't be in stock twice. Both can be reused once the earlier pallet has left.
- **Operations are instant.** The shuttle always ends at A1, and its status and battery are read-only data.
- **Auditors** can read everything that exists for inspection: map, details, shuttle, dashboard and activity. They can change nothing.

## 2. Architecture

```
Browser (React SPA) ──HTTPS, JSON, Authorization: Token──► Django + DRF ──► SQLite (local) / Postgres (hosted)
   │  TanStack Query polls GET /api/locations/ every 3 s
   └─ mutations: POST /api/operations/load|unload, /api/users/…
```

- **API:** Django 5.1 and DRF. Views stay thin. The stock rules live in `warehouse/services.py`, dashboard figures in `warehouse/stats.py`, and role checks in `accounts/permissions.py`.
- **UI:** React, TypeScript and Vite, with shadcn/ui components on Radix primitives, Tailwind tokens and TanStack Query. A small `StockProvider` holds the selected slot, the load dialog and the shuttle animation, so the map, the command palette, the dashboard and the shortcuts all share one set of actions.

## 3. Data model

| Model | Key fields | Notes |
|---|---|---|
| `User` | `username`, `role` (admin/auditor/technician), `is_active` | `is_active=False` means access removed. The account is never deleted, so history keeps its author. |
| `Location` | `code` (A1–E5), `row`, `column`, `kind` (transfer/storage) | 25 rows created by migration `0002`. Fixed. |
| `Pallet` | `pallet_number`, `barcode`, `product_name`, `quantity`, `location`, `status` (in_stock/dispatched), `loaded_at/by`, `unloaded_at/by` | Kept after unload (`dispatched`) for audit and history. |
| `Movement` | `action` (load/unload), `pallet`, `location`, `user`, `username`, `created_at` | Append-only activity log. Stores the username in case the account is later removed. |
| `Shuttle` | `code`, `name`, `status`, `battery_percent` (0–100), `position` | One row, SH-01. |

**Database-level guarantees:** partial unique indexes allow only one in-stock pallet per location, and make the pallet number and the barcode unique among in-stock pallets. Check constraints keep quantity within 1–10,000 and battery within 0–100. These hold even if application code has a bug or two requests race.

## 4. Workflows

**Load:**
1. The UI validates the form locally for instant feedback.
2. The API validates again in its serializer:
   - pallet number: 3–20 characters A–Z, 0–9 or `-`, stored in upper case
   - barcode: 8–14 digits
   - product: 1–80 characters, whitespace collapsed
   - quantity: a whole number from 1 to 10,000
   - location: B1–E5, not A1
3. The service opens a transaction, locks the location row, and checks the slot, the number and the barcode, each with its own message.
4. It inserts the pallet, logs a movement and parks the shuttle at A1.
5. The UI refreshes the floor, animates the shuttle along the aisle, selects the slot and offers **Undo**.

**Unload:**
1. The technician confirms inside the details panel (a second click, no pop-up) and the UI sends the pallet number it was showing.
2. The API refuses if the slot is empty (409: "already unloaded, maybe in another session"), or if it now holds a different pallet (409: "check the map"), so a stale screen can't remove the wrong pallet.
3. On success the pallet becomes `dispatched` and the UI offers **Put back**.

Undo and Put back are ordinary unload and load calls, so they obey the same rules and appear in the activity log. **Confirm vs undo:** unloading is routine, so it gets a light inline confirmation plus Undo. Removing a user's access is consequential, so it gets a full confirmation dialog whose button names the outcome ("Remove r.mehta").

**Live updates:** the map polls every 3 s, comfortably inside the 5 s requirement. Slots whose occupant changed since the last poll flash yellow. Polling pauses in hidden tabs and refreshes on focus. Push via WebSockets or SSE would cut latency but needs Channels and Redis or a long-lived worker, which is more infrastructure than the brief warrants.

## 5. Permissions

| Endpoint | admin | technician | auditor |
|---|---|---|---|
| `GET` locations, pallets, movements, shuttle, `me` | ✓ | ✓ | ✓ |
| `POST` load / unload | ✓ | ✓ | 403 |
| `GET` dashboard | ✓ | 403 | ✓ |
| `/api/users/…` | ✓ | 403 | 403 |

The UI mirrors this table (`src/auth/AuthContext.tsx`). The API is the guard, and Playwright checks both.

**User administration safeguards:**
- The API can only assign the auditor or technician role, matching "assign auditor or technician roles".
- Admin accounts keep their role.
- An admin can't change or deactivate themselves, and the last active admin can't be removed.
- Removing access or resetting a password deletes the user's token, so their open session ends at their next request.
- Passwords must be 12–128 characters with no spaces, and pass Django's similarity, common-password and numeric checks.

## 6. Authentication

DRF `TokenAuthentication`, sent in the `Authorization` header.
- **Why a header, not cookies:** the UI and API live on different hosted domains. Cookie sessions would need `SameSite=None` and cross-site CSRF handling. A header avoids both.
- **Login errors:** login is rate-limited per IP. A wrong password and a removed account get the same message, so accounts can't be probed.
- **Token storage:** the token lives in `sessionStorage`, so each tab signs in on its own (handy for testing two roles side by side) and the token is gone when the tab closes.
- **Accepted risk:** a successful XSS on this origin could read the token. Mitigations: React escapes all output and no HTML from data is rendered.
- **One token per user:** signing out ends all of that user's sessions. Per-device tokens with expiry are deferred work.

## 7. The 7-day history chart

**Definition:** for each past day, the number of storage locations occupied **at the end of that day** (midnight in `APP_TIME_ZONE`, default UTC). The bar for today is the **live** count and is ringed in yellow.

**How it's computed:** the API doesn't store daily numbers. It derives them from the pallet records: a pallet counts for a day if it was loaded before that midnight and not unloaded before it (`warehouse/stats.py`). So the chart can never disagree with the map, and it fills in by itself as real loads and unloads happen.

**Sample history:** `seed_demo` creates the nine current pallets plus seven past pallets, already dispatched, with load and unload times relative to the seeding day. Together they give end-of-day occupancy of **6, 7, 7, 9, 8, 8** for the six previous days and **9** today. The same seed always produces the same curve, and an API test asserts it. The history is ordinary data: after seeding, every load and unload becomes part of it.

## 8. Failure handling

| Situation | What happens |
|---|---|
| Invalid input | 400 with a message per field. The form shows each message under its field. |
| Occupied slot, duplicate number or barcode | 409 with a sentence and a short field message. The UI refreshes the floor so the user sees why. |
| Two sessions load the same slot at once | SQLite runs transactions in `IMMEDIATE` mode, so writers queue and the second sees the slot taken (409). On Postgres the row lock does the same. The unique index catches anything left (IntegrityError → 409). Playwright fires both requests together and expects exactly one 201 and one 409. |
| Stale unload | 409 if the slot is empty or holds a different pallet than the user saw. |
| Session revoked (access removed, password reset, signed out elsewhere) | 401 on the next request. The UI clears the session and says why. |
| API unreachable | Polling retries. The header shows "Reconnecting…" and the map shows a warning banner. Actions show "Cannot reach the server." |
| Warehouse full | The load dialog says so and disables submit. |

## 9. UI decisions

- **Look ("Concrete & Signal"):** concrete neutrals with graphite chrome. Safety yellow is used only for selection, focus and A1 (hazard stripes). Green and red are reserved for slot status, and status always also has an icon, hatching and text. Type: Barlow Condensed for headings and numbers, IBM Plex Sans for text, IBM Plex Mono for codes.
- **Accessibility:**
  - The map follows the ARIA grid pattern: one tab stop, arrow keys, Home/End.
  - Every control has a name, focus is visible, and touch targets are 44 px on phones.
  - Animations respect `prefers-reduced-motion`.
  - Form errors are tied to their fields with `aria-describedby`.
- **Layout across screen sizes:** a sidebar on desktop and a drawer on phones. Slot details sit in a side panel from tablet width up, and in a bottom sheet on phones.
- **Selects:** these are native `<select>` elements styled like shadcn's, for dependable keyboard, screen-reader and phone behaviour.
- **Sign-in background:** a 12 s muted loop of the floor plan being drafted, made entirely in code from the real layout (`public/film/`, about 1.1 MB). It has a pause button, and a still image under reduced motion.

## 10. Trade-offs and deferred work

| Chose | Over | Because |
|---|---|---|
| Polling (3 s) | WebSockets/SSE | Meets the 5 s requirement with no extra infrastructure. |
| Keep pallets as `dispatched` | Deleting on unload | Audit trail and a derivable history. |
| Derived history | A daily snapshot job | Always consistent and nothing to schedule. Cost: 7 small queries per dashboard load. |
| One token per user | Per-device tokens with expiry | Simpler, and revocation is immediate. |
| Native selects | Custom popovers | Reliable on phones and with assistive tech. |

**Deferred:**
- Per-device tokens with expiry.
- An audit log of admin actions (role changes, resets).
- Pagination and filters on the activity log.
- Editing and simulating shuttle status.
- Bulk moves between slots.
- Postgres-backed CI.
- Unit tests for UI components (coverage today is the end-to-end suite plus 28 API tests).
