# SAHAYE

Emergency healthcare coordination application for Gautam Buddha Nagar, Greater Noida and Noida. Existing React/Vite frontend and nine NestJS services are preserved. MongoDB is the source of truth; the browser talks only to the API gateway.

**Current delivery is the tested foundation milestone plus SOS request intake and no-service fallback, not the complete healthcare platform.** See [PROJECT_STATUS.md](PROJECT_STATUS.md) for exact coverage and next work. Live dispatch, hospital partnerships and Gemini are not connected. Use synthetic data during evaluation. For emergency assistance in India, call 112.

## Local setup (PowerShell, Node 22)

From `C:\SAHAYE-main`:

```powershell
npm ci
npm --prefix backend ci
npm --prefix frontend ci
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env
npm run build
```

Do not overwrite an existing `.env`. Edit the root `.env` locally: set your MongoDB URI and generate three distinct random secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_SERVICE_SECRET`. Do not send credentials through chat or commit `.env` files. To generate one secret, run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` in your own terminal. Repeat for each secret.

For a local database without Atlas, open a separate terminal:

```powershell
npm run dev:db
```

This starts a real MongoDB process on `127.0.0.1:27017`, with durable WiredTiger files in ignored `.local/mongo`. The first run may download a MongoDB binary. Use an existing MongoDB instance instead if port 27017 is occupied. Automated tests use separate disposable databases and never reset this database.

### Restart the local demo without a `.env` file

Use this only for the local demo database above. Open two PowerShell terminals from the project root. In terminal 1, start MongoDB:

```powershell
npm run dev:db
```

In terminal 2, generate fresh process-only secrets and start the application. This does not create or print a secrets file:

```powershell
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
function New-LocalSecret {
	$bytes = New-Object byte[] 48
	$rng.GetBytes($bytes)
	[Convert]::ToBase64String($bytes)
}
$env:NODE_ENV = 'development'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/sahaye_local'
$env:JWT_ACCESS_SECRET = New-LocalSecret
$env:JWT_REFRESH_SECRET = New-LocalSecret
$env:INTERNAL_SERVICE_SECRET = New-LocalSecret
$env:EVENT_BUS_MODE = 'http-bridge'
$env:CORS_ORIGINS = 'http://localhost:3000,http://127.0.0.1:3000'
$env:VITE_API_BASE_URL = '/api'
$env:VITE_SOCKET_URL = 'http://localhost:4000'
npm run dev
```

The demo data persists under `.local/mongo`. Process-only JWT secrets rotate on restart; log in again with the local demo credentials recorded in `PROJECT_STATUS.md`. Do not use these demonstration credentials outside this local instance.

Start the application in the original terminal:

```powershell
npm run dev
```

Frontend: `http://localhost:3000`. Gateway: `http://localhost:4000/api`. Interactive route documentation: `http://localhost:4000/api/docs`. Check all service connections with `http://localhost:4000/api/health/services`.

Ports: gateway 4000, identity 4001, patient 4002, hospital 4003, doctor 4004, ambulance 4005, emergency 4006, blood bank 4007, notification 4008. Root `.env` is loaded by services. Vite reads `frontend/.env`; only public `VITE_*` values belong there.

## Administrator bootstrap

Set `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD` and optionally `ADMIN_BOOTSTRAP_PHONE` in the root `.env`. The password requires 10–72 characters with uppercase, lowercase, number and symbol.

```powershell
npm run bootstrap:admin
```

Existing accounts are not promoted or overwritten. This inserts no fake hospitals, ambulances or patient records. `npm run seed` is an alias for this admin-only bootstrap. Public signup cannot create administrators. Hospital, ambulance and doctor registrations start `PENDING_VERIFICATION`; an administrator can activate an account using the protected user-status API. Entity verification (hospital/vehicle approval) is separate unfinished portal work.

## Tests

```powershell
npm --prefix frontend exec -- playwright install chromium
npm test
```

`npm test` builds all backend workspaces, runs Jest API integration tests against all nine services and an isolated real MongoDB process, then runs Playwright Chromium tests against another isolated stack. Browser tests reserve local ports 3000 and 4400, so stop your development frontend before running them. If invoking `npm run test:frontend` directly, build the backend first. Never point test helpers at production: they always create and select their own database.

The API suite covers account validation, concurrency, authentication, authorization, sessions, profile persistence, SOS intake, admin verification and OPD schedule booking/collision handling. Browser tests cover signup/login/logout, persisted profile/contact edits, QR rendering, cross-account isolation, OPD booking/cancellation, hospital and ambulance coordination, admin verification, mobile form layout and GPS/manual SOS intake. They do not establish full operational readiness of the remaining portals. Screenshots/traces are under ignored `frontend/test-results`.

## Architecture and limitations

- Identity owns users, password hashes and refresh sessions. Gateway requests verify live database session state. Logout, password changes and suspension revoke access; token rotation is atomic.
- Patient owns health profiles and contacts. Newly created profiles disable medical sharing until opted in. Patient A cannot access patient B's profile. General responder access by patient ID is intentionally denied until assignment-scoped authorization is implemented. Verified responders can use consent-enabled Health QR lookup; access events go through notification-service.
- Query caches are recreated on account changes, persisted user/role data is not trusted, and expired sessions are refreshed through one in-flight request per browser tab.
- Emergency intake accepts real GPS coordinates or a manual pickup address. An address-only request does not run distance matching or create fake coordinates. It stays pending; no address geocoder or manual dispatch operator is connected. Basic status/history/cancellation work. Full ambulance assignment, map tracking, provider retries and hospital pre-alert reliability remain unfinished.
- Existing routing estimates and ambulance movement simulator are simulations. Email/SMS/WhatsApp delivery require provider credentials; HTTP event bridge delivery is best effort and is not a durable outbox. The patient QR image contains only the opaque identifier; camera scanning UI and full responder authorization lifecycle remain incomplete.
- Email verification/recovery delivery, full provider CRUD, appointment rescheduling/provider management, blood inventory workflows, operational reports and Gemini remain incomplete or unverified. The four portal layouts exist; many operations still show explicit development placeholders.
- Tokens are stored in browser localStorage. A production review should address XSS defenses, retention/deletion, durable audit delivery, verified responder onboarding and all outstanding authorization issues before processing real patient data.

See [API.md](API.md), [DEPLOYMENT.md](DEPLOYMENT.md), [IMPLEMENTATION_REPORT.md](IMPLEMENTATION_REPORT.md) and [PROJECT_AUDIT.md](PROJECT_AUDIT.md). No deployment or paid resource creation has been performed.
