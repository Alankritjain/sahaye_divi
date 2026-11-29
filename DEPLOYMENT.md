# Deployment preparation — not deployed

Do not deploy this development milestone for real emergency use. Complete the remaining workflows and authorization review in PROJECT_STATUS.md first. No hosting settings, existing deployments, Atlas resources or paid services were changed.

## MongoDB Atlas

Create a dedicated application database/user and configure network access for the chosen backend environment. Put the connection URI in backend environment variables only, with a database name. All services use `MONGODB_URI` by default; service-specific `*_MONGODB_URI` variables can override it. Separate databases are supported but shared deployment configuration must be consistent.

For an existing database, review migrations in staging with a backup before applying this code:

- Normalize existing user phone numbers and resolve duplicate numbers before adding the unique phone index. A sparse unique index permits omitted numbers, not duplicate empty strings. No migration was run against an existing database.
- Existing refresh-token rows have no `accessJti` and will no longer authorize access. Require a fresh login after upgrading.
- The old schema created both an ordinary and TTL `expiresAt_1` index on refresh tokens. Inspect `refreshtokens.getIndexes()` and have an operator convert/recreate that index with `expireAfterSeconds:0` if needed. The code now declares only the TTL index.
- Foreign keys now declare proper ObjectId schema types. Check legacy rows for string IDs before migrating; this milestone does not rewrite existing data.
- New patient profiles default sharing to false; existing consent choices are preserved.

## Render backend

`render.yaml` describes one public API gateway and eight private Docker services. Docker build context is `backend`; the image builds the existing workspaces and starts the service selected by `SERVICE_NAME`. It does not combine services or introduce a new backend. Automatic deployment is disabled. The Docker image/Render deployment have not been executed in this environment.

Before using the template after explicit deployment approval:

1. Create a shared Render environment group named `sahaye-runtime`. Set `NODE_ENV=production`, `PORT=10000`, `MONGODB_URI`, and three different random secrets of at least 32 characters: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_SERVICE_SECRET`. The application refuses development secrets in production.
2. Set `CORS_ORIGINS` to the exact frontend HTTPS origin. Set `EVENT_BUS_MODE=http-bridge` for a staging evaluation, or configure a durable RabbitMQ provider and validate event delivery before operational use. The bridge's current best-effort delivery is a known limitation.
3. Populate all service URL variables from `.env.example` with each Render service's actual internal HTTP address and port: `IDENTITY_SERVICE_URL`, `PATIENT_SERVICE_URL`, `HOSPITAL_SERVICE_URL`, `DOCTOR_SERVICE_URL`, `AMBULANCE_SERVICE_URL`, `EMERGENCY_SERVICE_URL`, `BLOOD_BANK_SERVICE_URL`, `NOTIFICATION_SERVICE_URL`, `GATEWAY_URL`. Include `http://`; do not guess generated hostnames. These are operator-supplied shared-group values, not automatically interpolated by the template.
4. Review service region/plans and expected costs, then create the approved services. The private services must remain private. Restart after URLs are populated, verify `/api/health/services` reports database connectivity for each service, and run staging smoke tests.
5. Bootstrap an administrator using the identity service's environment and `node scripts/bootstrap-admin.cjs`; supply bootstrap variables only while performing that operation, then remove the password variable.

The shared environment group must already exist; the template intentionally contains no real secrets. See the official [Render Blueprint specification](https://render.com/docs/blueprint-spec) for private services, groups and service address references.

## Netlify frontend

The root `netlify.toml` builds `frontend` using `npm ci && npm run build`, publishes `dist`, and rewrites browser routes to `index.html`. Set these Netlify build environment variables before an approved deployment:

```text
VITE_API_BASE_URL=https://YOUR-GATEWAY.onrender.com/api
VITE_SOCKET_URL=https://YOUR-GATEWAY.onrender.com
```

Never set MongoDB, JWT, internal service or Gemini secrets as `VITE_*` variables. Validate login, page refresh on `/patient/profile`, role routing and the browser console after deploying to staging. See official [Vite on Netlify guidance](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/).

## External dependencies still needed

- Atlas URI/network access for hosted data; local MongoDB is already supported.
- Verified hospital and ambulance partners, real dispatch acceptance and location sources.
- A maps/routing provider for live routes/ETAs. Current route estimates and movement simulation are not live integrations.
- Email/SMS/WhatsApp provider credentials and verified delivery workflows; password recovery delivery remains incomplete.
- A backend Gemini adapter and `GEMINI_API_KEY`. The placeholder variable alone does not enable Gemini; the adapter is future work.
- Operational privacy/support contacts, retention/deletion controls, reliable audit/event delivery and production security review.
