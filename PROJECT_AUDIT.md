# SAHAYE — Project Audit (Phase 1)

## Follow-up audit — 30 November 2026

The sections below this follow-up retain the original 26 November build audit. The current workspace has no `.git` directory; changes are local files, not a commit or PR. Repository structure, route declarations, shared infrastructure, schemas, auth/profile code and existing portal/API usage were inspected before implementation. This is not a completed security review of every healthcare workflow.

New issues found and repaired in the foundation milestone:

- All eight schema files used runtime `Types.ObjectId` in property metadata. In the installed Nest/Mongoose combination these became `Mixed`, preventing ID casting. Integration tests reproduced rejected valid sessions. All foreign-key declarations now use `Schema.Types.ObjectId`.
- Refresh-token expiry had competing normal and TTL indexes, breaking database initialization; one TTL index remains.
- Registration lacked required phone/consent/strong-password validation. Mobile login, editable account details and authenticated password change were absent.
- Gateway JWT checks did not check account/session state, so logout/suspension did not immediately invalidate access. Session checks, atomic refresh rotation and password token versions now address this.
- Persisted browser identity was trusted and query caches survived account changes. Current identity is fetched from the server and caches are isolated per account.
- Patient profile fields (`name`, `existingConditions`) and QR URL did not match the API. Emergency-contact/history editors were missing. These are repaired and browser-tested.
- Admin user rows used `_id` where the API returns `id`; status changes and pagination were broken. Corrected and added browser coverage.
- SOS sent the wrong payload/category, invented fixed coordinates when location permission was denied, claimed help was coming without acceptance, and linked to a missing status page. Intake, manual address fallback, basic status/history/cancellation and honest messages now work. This does not complete provider dispatch.
- Homepage hardcoded Online indicators and an unsupported response-time statistic were removed.
- Root scripts pointed at missing seed/reset/test files. Tests and admin bootstrap now exist; the nonexistent reset command was removed.

Remaining findings for the next milestones: hospital response UI and ambulance trip/availability actions still mismatch existing backend contracts; admin verification widgets use wrong URLs/payloads; appointment and blood request workflows need ownership/concurrency review; hospital emergency matching contains simulated routing and pre-alert delivery is best effort. Many route screens remain explicit placeholders. See PROJECT_STATUS.md before continuing.

Actual executed checks and current results are recorded in PROJECT_STATUS.md and IMPLEMENTATION_REPORT.md; the historical failures below are superseded where explicitly repaired.

Audited: 26 Nov 2026, from the uploaded `FULLSTACK_SAHAYE_1.zip` (node_modules excluded).
Everything below was observed by running commands, not assumed.

## 1. Repository layout
- `backend/` — npm workspaces: `packages/common` + 9 NestJS services
  (api-gateway, identity, patient, hospital, doctor, ambulance, emergency, blood-bank, notification).
- `frontend/` — React 19 + Vite 8 + TypeScript 7 + Tailwind 4 + zustand + react-query + socket.io-client.
- Root `package.json` with `dev`, `build`, `test`, `seed` scripts. Root `.env.example` (placeholders only, no real secrets found).

## 2. Build results (actually run)
| Target | Result |
|---|---|
| Backend `npm install` | OK (`npm ci` fails: lockfile out of sync — use `npm install`) |
| `@sahaye/common` | builds |
| api-gateway, identity, patient, hospital, ambulance, emergency, blood-bank | build OK |
| **doctor-service** | **FAILS** — `doctor.service.ts:150` `OpdSlotDto[]` vs `OpdSlot[]` (`slotDurationMinutes` optional vs required) |
| **notification-service** | **FAILS** — `notification.service.ts:47` returns `{processed, duplicate}` where `Promise<void>` expected |
| **Frontend `npm run build`** | **FAILS — 102 TypeScript errors** |
| Frontend `vite build` alone | **FAILS** — Tailwind v4 cannot be used as a PostCSS plugin the old way |

## 3. Frontend findings
Root causes of the 102 errors:
1. **`@/` import alias is not declared in `tsconfig.app.json`** (it exists only in `vite.config.ts`). Causes all 39 TS2307 errors, and the 30 TS7006 / 1 TS18046 errors cascade from the missing types.
2. **32 unused-import errors** (`import React`, unused icons/vars) under `noUnusedLocals`.
3. **Tailwind mismatch**: `tailwindcss@4` installed, but config uses v3 style (`@tailwind base;`, `tailwindcss` in `postcss.config.js`, `tailwind.config.js`).
4. **No routing**: `src/App.tsx` and `src/main.tsx` are still the untouched Vite starter template. No `BrowserRouter`, no `QueryClientProvider`, no routes. **None of the existing pages/layouts are reachable.**
5. No `.test` files, no frontend `test` script (root `npm test` will fail).

Existing UI work (preserved, to be wired up):
- Landing, Login, Register pages.
- 4 layouts: Patient, Hospital, Ambulance, Admin.
- Patient: Dashboard, SOS, Profile, Emergencies, Hospital/Doctor/Blood-bank search, Notifications.
- Hospital: Dashboard, Readiness. Ambulance: Dashboard. Admin: Dashboard, Users.
- Infra: axios client with token refresh (`lib/api.ts`), socket client, zustand auth store, `ProtectedRoute`, `Toast`, `ErrorBoundary`.
- Design tokens (forest green `#063C32`, ivory-ish `#F7FAF8`, emergency red `#E53935`) in `index.css` + `tailwind.config.js`.

Not found in the frontend: any "call 112" option, simulation-mode labelling, appointments UI, Health QR UI, blood-request UI beyond search, most admin sub-pages, most hospital/ambulance sub-pages.

## 4. Backend findings
- **API Gateway has ~80 routes** covering auth, patients, emergencies, hospitals, doctors, appointments, ambulances, blood banks, notifications, admin, complaints.
- **Emergency state machine exists** (`EmergencyStatus` + `EMERGENCY_TRANSITIONS` in `packages/common/src/constants.ts`); simulation references exist in emergency + ambulance services.
- **No separate Appointment Service or Admin Service.** Appointments live inside doctor-service; admin routes are in the gateway. This differs from the brief's "expected modules" but is workable — decide before restructuring.
- **Missing files referenced by scripts**: `scripts/seed-demo.ts`, `scripts/reset-dev.ts`, `backend/jest.config.js`, `backend/jest.e2e.config.js`. `npm run seed` / `npm test` cannot work.
- **Zero tests** anywhere (unit, integration, auth, RBAC, matching, assignment, appointments, blood).
- Not yet verified (needs a database): whether services actually start, talk to each other, and persist data.

## 5. Is frontend connected to backend?
Partially in code (pages call `api.get/post` to gateway paths), but **not in practice**: the app cannot render (no router) and cannot compile. Gateway-path-to-page matching has not been verified yet.

## 6. Security notes
- No real credentials found in the tree (checked for Mongo URIs with passwords).
- `.env.example` is placeholders only. Keep real `.env` out of git (`.gitignore` exists).

## 7. Deployed site comparison
`https://sahayesos.netlify.app/` was not compared in this audit. Do this before any visual change.
