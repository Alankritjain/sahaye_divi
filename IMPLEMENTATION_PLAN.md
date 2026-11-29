# SAHAYE — Implementation Plan

Each milestone ends with: build passes, tests I actually ran, and an update to PROJECT_STATUS.md.

## Milestone A — Stabilise (Phase 2)  ✅ DONE (builds pass; see PROJECT_STATUS.md)
1. Backend: fix doctor-service and notification-service type errors (2 small fixes).
2. Frontend: add `@/*` path alias to `tsconfig.app.json`.
3. Frontend: migrate Tailwind to v4 setup (`@tailwindcss/postcss`, `@import "tailwindcss"` + `@config`) keeping all existing colours/animations.
4. Frontend: remove unused imports; type the `useQuery` callbacks.
5. Frontend: replace Vite starter `App.tsx` with real router + `QueryClientProvider`, using existing layouts, pages and `ProtectedRoute`.
6. Remove `App.css` starter styles only if unused (inspect first).
Exit: `npm run build` passes in both `backend/` and `frontend/`.

## Milestone B — Database + auth — implemented and tested 30 November 2026
Real MongoDB integration tests, account/session/RBAC/profile repair, private admin bootstrap, local persistent MongoDB helper, browser workflow tests and documentation. No fake healthcare seed data added. Atlas credentials remain external configuration; local testing does not require them. See PROJECT_STATUS.md for actual results and follow-up gaps.

## Milestone C — Core modules (Phase 5)
Verify patient, hospital, doctor, ambulance CRUD against the pages.

## Milestone D — SOS workflow (Phases 6–7)
Verify matching, hospital pre-arrival notification, ambulance assignment (no duplicate active assignment), timeout/rejection handling, simulation mode label, 112 button. Tests for each.

## Milestone E — Portals (Phase 8)
Add missing pages per portal; loading / error / empty states on every page.

## Milestone F — Appointments, blood bank, Health QR (Phases 9–10)
Double-booking prevention test; inventory tests; revocable QR token (no medical data inside the QR).

## Milestone G — Realtime + admin (Phases 11–12)
## Milestone H — E2E tests + deployment docs (Phases 13–14)
Render + Netlify config, `.env.example`, README, local setup guide (PowerShell). No production deploy without your approval.

## Current execution — 30 November 2026
Retain appointments in doctor-service and administration in the gateway. No duplicate services.
Complete Milestone B before expanding the portals:
1. Validate signup, consent, unique normalized email/mobile and passwords; prohibit public admin signup.
2. Implement persisted account edits and password changes; revoke sessions on logout, password change and suspension.
3. Validate sessions at the gateway, synchronize browser authentication and isolate cached patient data between accounts.
4. Repair patient profile field/API mismatches and provide emergency-contact editing.
5. Run integration tests through a real gateway, identity service, patient service and isolated MongoDB process. Atlas credentials are not needed for isolated tests.
6. Document exact results, local setup, deployment preparation and remaining milestones. Do not deploy.
