# API: tested foundation and SOS intake

Base: `/api` on the gateway. REST responses are plain JSON. The existing frontend Axios client normalizes success responses into `{success:true,data:...}` for components. Errors contain `statusCode`, `message`, `error`, `requestId`, `service`, `path`, `timestamp`. Validation errors may contain an array of messages.

| Method and path | Access | Behavior |
|---|---|---|
| POST `/auth/register` | Public, rate limited | `{name,email,phone,password,role,termsAccepted:true}` creates a user and returns `{user,accessToken,refreshToken}`; admin is prohibited; duplicate email/mobile returns 409 |
| POST `/auth/login` | Public, rate limited | `{email,password}`; the `email` field also accepts a mobile number; invalid credentials 401 |
| POST `/auth/refresh` | Public | `{refreshToken}` rotates exactly once and returns fresh tokens/user |
| POST `/auth/logout` | Public | `{refreshToken}` revokes that session; possession of the token authorizes revocation |
| GET `/auth/me` | Authenticated | Current database account, no password hash |
| PATCH `/auth/me` | Authenticated | `{name,phone}` updates only these account fields; unknown fields rejected |
| POST `/auth/change-password` | Authenticated, rate limited | `{currentPassword,newPassword}`; revokes all sessions; login required afterward |
| GET `/patients/me` | Patient/guardian (admin may read its own profile) | Gets/atomically creates the signed-in user's health profile |
| PUT `/patients/me` | Patient/guardian | Updates profile fields; no owner/userId changes permitted |
| PUT `/patients/me/consent` | Patient/guardian | Boolean sharing preferences |
| POST `/patients/me/qr/regenerate` | Patient/guardian | Replaces the opaque QR token and invalidates the old one |
| POST `/patients/qr/lookup` | Active responder/admin | `{healthQrToken}`; verifies consent and emits an audit event; never public |
| GET `/patients/:id/emergency-info` | Owner/admin | Other patient accounts and general provider access denied |
| GET `/admin/users` | Admin | Paginated list; `page`, `limit`, `search`, `role`, `status` filters |
| PATCH `/admin/users/:id/status` | Admin | `{status:'ACTIVE'\|'SUSPENDED'\|'PENDING_VERIFICATION'}`; suspension revokes sessions |
| POST `/emergencies` | Patient/guardian | `{category,lat?,lng?,address?,description?,transportMode?}`; coordinates must be a pair; without coordinates, a clear pickup address is required |
| GET `/emergencies/my` | Patient/guardian | Own emergency history (array) |
| GET `/emergencies/:id` | Participants/admin | Status and timeline; other patients denied |
| PATCH `/emergencies/:id/status` | Participants/admin | Patient may only request `{status:'CANCELLED',note?}`; valid state transition required |

Health profile fields: `fullName`, `dateOfBirth`, `age`, `gender`, `phone`, `email`, `bloodGroup`, `allergies[]`, `medicalConditions[]`, `medications[]`, `medicalHistory[{condition,notes?,diagnosedYear?}]`, `emergencyContacts[{name,relationship,phone,isPrimary?}]`, `insuranceProvider`, `insuranceId`, `city`, `address`. Account contact details and medical-profile contact details are distinct records.

Consent keys: `shareMedicalOnSos`, `allowHospitalAccessDuringEmergency`, `allowAmbulanceBasicVitals`, `allowQrEmergencyLookup`. New profiles default to false. Turning off QR consent disables responder lookup; regeneration invalidates copied identifiers. Existing profiles retain previously stored consent values.

Emergency categories: `ROAD_ACCIDENT`, `CARDIAC`, `BREATHING`, `STROKE`, `BLEEDING`, `OTHER`. Transports: `AMBULANCE`, `SELF_DRIVE`. An intake response is not provider confirmation. Without eligible hospitals or GPS, initial status is `MATCHING`.

Authenticated calls use `Authorization: Bearer <accessToken>`. User identity/role headers supplied by browsers are ignored. The gateway calls internal `POST /internal/auth/session` to validate session state, then generates trusted forwarding headers. Internal endpoints require `x-internal-service-secret` and must stay on private networking. Do not expose this secret to Vite.

Existing forgot/reset-password and email-verification endpoints remain in the code, but production delivery is incomplete; they are not claimed as complete. Remaining hospital, doctor, ambulance, blood-bank and admin route definitions are in gateway Swagger and source and need workflow-level verification.
