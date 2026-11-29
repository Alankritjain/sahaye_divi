# SAHAYE — current project status

Updated: **30 November 2026 (Asia/Calcutta)**.

## Delivered milestone

Foundation milestone implemented and tested, preserving the React/Vite frontend, design and nine NestJS services. Also repaired the SOS intake/no-service path and basic status/history/cancellation. **The full master specification is not complete and this is not ready for real emergency operations.**

Follow-up portal milestone implemented and tested on 30 November 2026: corrected hospital readiness/bed-count and ambulance availability/trip API contracts, including the hospital response method, payload, and state. Repaired admin dashboard metrics and added admin-only verification queues/actions for hospitals, doctors, ambulances, and blood banks. Connected patient OPD booking/history/cancellation to the API, validated published schedules and doctor verification, and added atomic slot reservation. Added a hospital eligibility gate before SOS requests can auto-notify or manually select a facility. The supplied master-spec attachment was not present in the workspace; this continuation follows the existing repository handoff and documentation.

Completed and verified:

- MongoDB signup, normalized unique email/mobile, strong password validation/hash, required terms/privacy consent, protected login and role restrictions.
- Persisted account name/mobile edits, password changes, logout, live database session validation, suspension/restoration and single-use refresh rotation.
- Server-validated identity on reload, guardian/doctor routing, account settings, separate query caches per account and mobile form validation.
- Patient health profile, contacts/history, consent settings, QR identifier regeneration and authorized audited QR lookup. The private opaque token renders as a local scannable SVG; camera scanning UI and full responder authorization lifecycle remain incomplete.
- Admin user list/search/pagination and suspend/activate API/UI contract repaired.
- Admin dashboard metrics now read the nested gateway response; all four provider verification lists are admin-only, status-filtered, and use the persisted verification DTO.
- Hospital readiness and bed counts use the selected owned hospital ID and actual persisted fields. Hospital emergency responses use `POST /emergencies/:id/hospital-response` and the `HOSPITAL_NOTIFIED` state.
- Ambulance dashboards now use owned vehicle/trip arrays, ID-scoped driver/vehicle availability, `GET /ambulances/trips/mine`, `POST` trip responses, and backend status names such as `ACCEPTED`. Unverified vehicles cannot be marked available in the portal.
- SOS saves genuine coordinates or a manual address, never invented coordinates. Automated hospital notification now requires a VERIFIED, non-demo facility that is accepting emergencies, has recent relevant bed capacity, and has relevant specialty coverage or a verified available emergency doctor. Closed, unverified, or stale-capacity facilities remain suggestions and are not auto-selected; manual selection has the same eligibility gate. Manual-address requests remain pending without distance matching. Status page/history/timeline/cancellation and 112 link work; no provider confirmation is implied.
- All foreign keys use actual ObjectId schema types; conflicting token-expiry indexes fixed. Production configuration rejects default secrets.
- Admin bootstrap, local MongoDB helper, environment examples, local setup/API/deployment documentation and deployment templates.

## Executed validation

| Check | Actual result |
|---|---|
| Backend `npm test` (includes production build of common + all nine services) | PASS; 19/19 API integration tests |
| Frontend `npm run build` | PASS; 2,427 modules |
| Playwright Chromium | PASS; 10/10 browser tests, including admin verification, OPD booking/history/cancellation, hospital readiness, synthetic emergency acceptance, ambulance assignment/acceptance, and a simulated trip transition |
| Backend/frontend `npm ci --dry-run --ignore-scripts --no-audit --no-fund` | PASS; lockfile consistency checked |
| Mobile signup screenshot | Captured and visually inspected; no horizontal overflow at 390 px |
| Real MongoDB connectivity | PASS in isolated test stacks; all nine services started |
| MongoDB Atlas / real provider integrations | Not configured or tested |
| Docker build / Render / Netlify deployment | Not executed; Docker daemon unavailable; templates and instructions only |

Non-failing warnings: frontend bundle exceeds 500 kB; Vite warns about future native-config handling of `__dirname`; PostCSS dev-server warning; test runner color-environment warnings. These do not establish that every existing page is console-error-free. Auth/profile browser test explicitly checks uncaught JavaScript errors.

## Resume here — next milestone

1. Implement hospital profile and ambulance/vehicle/driver CRUD and remaining provider profile workflows. Preserve current services and schemas.
2. Replace remaining provider/admin placeholder routes with tested CRUD. Finish admin entity management/reporting screens. Account verification is separate from hospital/vehicle verification.
3. Add assignment-scoped access to patient medical data. Generic responder access by patient ID is deliberately denied; do not loosen this based only on a self-selected role. Verify the provider entity and active assignment.
4. Finish OPD rescheduling and hospital/doctor appointment-management views; patient booking, cancellation and atomic double-booking protection are implemented. Continue reviewing doctor-service ownership checks.
5. Finish blood-bank inventory/request operations with atomic stock updates, ownership and audit tests.
6. Complete Health QR camera scanning, explicit revocation lifecycle and audit history UI. The QR image and consent-off/regeneration controls work; existing controls invalidate old identifiers.
7. Finish SOS durable pre-alert, rejection/retry/alternate selection, manual-location resolution, map tracking and concurrent assignment prevention. Current status view polls; no live GPS feed is connected. Hospital acceptance and simulated ambulance trip acceptance are implemented, but no external dispatch is connected.
8. Implement backend Gemini adapter and graceful unavailable state. `GEMINI_API_KEY` is only a reserved configuration entry today.
9. Implement production email verification/password recovery delivery, durable audit/event outbox, privacy/support/retention/deletion workflows and complete security review.
10. Complete all portal workflow tests, responsive QA and approved staging deployment. Do not deploy or incur costs without explicit approval.

## Integrations and simulations

Tests use a real disposable MongoDB process, not mocked database success. Local development helper supports persistent MongoDB files; Atlas credentials remain user-supplied. HTTP event bridge and in-app notifications exist; delivery failure is currently best effort. Route/ETA fallback and ambulance movement simulator are simulations. Hospital/ambulance acceptance test data is synthetic and isolated to the test stack. No ambulance/hospital partnership, map API, SMS, WhatsApp, SMTP or Gemini key was configured. A new `.local/mongo` directory was created for local development; no pre-existing database was present or modified, no `.env` files were created, and no paid resource or deployment was changed. The local demo admin is `admin.demo@sahaye.local` with password `SahayeAdmin!2026`.

## Local demo runtime

Frontend: `http://localhost:3000`. Gateway: `http://localhost:4000/api`; service health: `http://localhost:4000/api/health/services`. Persistent development MongoDB is `mongodb://127.0.0.1:27017/sahaye_local`, stored under ignored `.local/mongo`. The app and database were running at handoff; browser is open to the admin dashboard.

All accounts are synthetic, local-only demonstration records. Patient profile conditions/contact/history are explicitly synthetic. Provider account/entity verification is still pending; hospital readiness is closed, and ambulance availability is off. Do not treat these as real care providers or dispatch. Credentials:

| Portal | Email | Password |
|---|---|---|
| Patient | `patient.demo@sahaye.local` | `SahayePatient!2026` |
| Hospital | `hospital.demo@sahaye.local` | `SahayeHospital!2026` |
| Ambulance | `ambulance.demo@sahaye.local` | `SahayeAmbulance!2026` |
| Admin | `admin.demo@sahaye.local` | `SahayeAdmin!2026` |

Restart procedure is documented in README.md. JWT and internal secrets are generated in the launch process only and are not written to `.env`; restarting rotates them, so sign in again with the credentials above.

Read README.md for exact commands, API.md for the tested API contract, DEPLOYMENT.md for deployment preparation/migration notes and IMPLEMENTATION_REPORT.md for the file list and validation results. Continue from this state rather than repeating the earlier build-only milestone.
