const request = require('supertest');
const bcrypt = require('bcryptjs');
const { startStack } = require('./stack.cjs');
let stack, api;
const password = 'TestPatient!234';
let counter = 0;
const payload = (extra = {}) => ({ name: 'Test Patient', email: `patient${++counter}@example.test`, phone: `+9198${String(counter).padStart(8, '0')}`, password, role: 'PATIENT', termsAccepted: true, ...extra });
async function register(extra) {
  const input = payload(extra);
  const response = await api.post('/api/auth/register').send(input).expect(201);
  return { ...response.body, input };
}
const auth = token => ({ Authorization: `Bearer ${token}` });
beforeAll(async () => { stack = await startStack(); api = request(stack.origin); }, 180000);
afterAll(async () => { if (stack) await stack.close(); });

test('signup stores a normalized, hashed account and consent in MongoDB', async () => {
  expect(stack.sessions.schema.path('userId').instance).toBe('ObjectId');
  expect(stack.patients.schema.path('userId').instance).toBe('ObjectId');
  const account = await register({ email: ' MixedCase@Example.test ', phone: '9876543210' });
  expect(account.user.email).toBe('mixedcase@example.test');
  expect(account.user.phone).toBe('+919876543210');
  expect(account.user.passwordHash).toBeUndefined();
  const stored = await stack.users.findById(account.user.id).select('+passwordHash');
  expect(await bcrypt.compare(password, stored.passwordHash)).toBe(true);
  expect(stored.termsAcceptedAt).toBeInstanceOf(Date);
  const session = await stack.sessions.findOne({ userId: stored._id });
  expect(session.tokenHash).not.toBe(account.refreshToken);
  await api.post('/api/auth/login').send({ email: '9876543210', password }).expect(201);
  await api.post('/api/auth/login').send({ email: 'MIXEDCASE@EXAMPLE.TEST', password }).expect(201);
});

test('rejects weak passwords, missing consent, invalid phones, admin signup and mass assignment', async () => {
  for (const extra of [{ password: 'weak' }, { termsAccepted: false }, { termsAccepted: undefined }, { phone: '12' }, { status: 'ACTIVE' }]) {
    await api.post('/api/auth/register').send(payload(extra)).expect(400);
  }
  await api.post('/api/auth/register').send(payload({ role: 'ADMIN' })).expect(403);
});

test('duplicate email/mobile and concurrent signup return 409 without duplicate users', async () => {
  const account = await register();
  await api.post('/api/auth/register').send(payload({ email: account.user.email.toUpperCase() })).expect(409);
  await api.post('/api/auth/register').send(payload({ phone: account.user.phone })).expect(409);
  const input = payload();
  const results = await Promise.all([api.post('/api/auth/register').send(input), api.post('/api/auth/register').send(input)]);
  expect(results.map(r => r.status).sort()).toEqual([201, 409]);
  expect(await stack.users.countDocuments({ email: input.email })).toBe(1);
});

test('invalid credentials, missing/forged/expired JWTs and direct service requests are rejected', async () => {
  const account = await register();
  await api.post('/api/auth/login').send({ email: account.user.email, password: 'WrongPass!99' }).expect(401);
  await api.get('/api/auth/me').expect(401);
  await api.get('/api/auth/me').set(auth('forged')).expect(401);
  const { JwtService } = require('@nestjs/jwt');
  const expired = new JwtService().sign({ sub: account.user.id, jti: 'expired' }, { secret: process.env.JWT_ACCESS_SECRET, expiresIn: -1 });
  await api.get('/api/auth/me').set(auth(expired)).expect(401);
  await request(await stack.patient.getUrl()).get('/patients/me').set({ 'x-user-id': account.user.id, 'x-user-role': 'ADMIN' }).expect(401);
});

test('gateway ignores spoofed role headers and patient A cannot read or overwrite patient B', async () => {
  const a = await register(); const b = await register();
  await api.get('/api/admin/users').set({ ...auth(a.accessToken), 'x-user-role': 'ADMIN' }).expect(403);
  await api.put('/api/patients/me').set(auth(a.accessToken)).send({ fullName: 'Patient A', bloodGroup: 'O+', medicalConditions: ['Synthetic condition'], emergencyContacts: [{ name: 'Contact', relationship: 'Sibling', phone: '+919999999999', isPrimary: true }], medicalHistory: [{ condition: 'Synthetic history', notes: 'Test only' }] }).expect(200);
  const bProfile = await api.get('/api/patients/me').set(auth(b.accessToken)).expect(200);
  expect(bProfile.body.medicalConditions).toEqual([]);
  expect(bProfile.body.fullName).toBe('Test Patient');
  await api.get(`/api/patients/${b.user.id}/emergency-info`).set(auth(a.accessToken)).expect(403);
  await api.put('/api/patients/me').set(auth(a.accessToken)).send({ userId: b.user.id, fullName: 'Hijack' }).expect(400);
  await api.post('/api/auth/logout').send({ refreshToken: a.refreshToken }).expect(201);
  const signedIn = await api.post('/api/auth/login').send({ email: a.user.email, password }).expect(201);
  const saved = await api.get('/api/patients/me').set(auth(signedIn.body.accessToken)).expect(200);
  expect(saved.body.fullName).toBe('Patient A');
  expect(saved.body.emergencyContacts).toHaveLength(1);
  expect(saved.body.medicalHistory[0].condition).toBe('Synthetic history');
});

test('concurrent first profile reads produce one persistent profile', async () => {
  const account = await register();
  const results = await Promise.all(Array.from({ length: 4 }, () => api.get('/api/patients/me').set(auth(account.accessToken))));
  expect(results.map(r => r.status)).toEqual([200, 200, 200, 200]);
  expect(new Set(results.map(r => r.body._id)).size).toBe(1);
});

test('account edits persist and cannot elevate roles or reuse another mobile', async () => {
  const a = await register(); const b = await register();
  await api.patch('/api/auth/me').set(auth(a.accessToken)).send({ name: 'Edited User', phone: '+919777777777' }).expect(200);
  const me = await api.get('/api/auth/me').set(auth(a.accessToken)).expect(200);
  expect(me.body.name).toBe('Edited User');
  await api.patch('/api/auth/me').set(auth(a.accessToken)).send({ name: 'Admin', phone: '+919777777777', role: 'ADMIN' }).expect(400);
  await api.patch('/api/auth/me').set(auth(a.accessToken)).send({ name: 'Duplicate', phone: b.user.phone }).expect(409);
});

test('refresh is single-use and concurrent rotation has only one winner', async () => {
  const account = await register();
  const results = await Promise.all([api.post('/api/auth/refresh').send({ refreshToken: account.refreshToken }), api.post('/api/auth/refresh').send({ refreshToken: account.refreshToken })]);
  expect(results.map(r => r.status).sort()).toEqual([201, 401]);
  const next = results.find(r => r.status === 201).body;
  await api.get('/api/auth/me').set(auth(next.accessToken)).expect(200);
  await api.get('/api/auth/me').set(auth(account.accessToken)).expect(401);
});

test('logout revokes access and refresh tokens immediately', async () => {
  const account = await register();
  await api.post('/api/auth/logout').send({ refreshToken: account.refreshToken }).expect(201);
  await api.get('/api/auth/me').set(auth(account.accessToken)).expect(401);
  await api.post('/api/auth/refresh').send({ refreshToken: account.refreshToken }).expect(401);
});

test('password change verifies the old password and ends every session', async () => {
  const account = await register();
  const second = await api.post('/api/auth/login').send({ email: account.user.email, password }).expect(201);
  await api.post('/api/auth/change-password').set(auth(account.accessToken)).send({ currentPassword: 'wrong', newPassword: 'ChangedSecret!123' }).expect(400);
  await api.post('/api/auth/change-password').set(auth(account.accessToken)).send({ currentPassword: password, newPassword: 'ChangedSecret!123' }).expect(201);
  for (const token of [account.accessToken, second.body.accessToken]) await api.get('/api/auth/me').set(auth(token)).expect(401);
  await api.post('/api/auth/refresh').send({ refreshToken: second.body.refreshToken }).expect(401);
  await api.post('/api/auth/login').send({ email: account.user.email, password }).expect(401);
  await api.post('/api/auth/login').send({ email: account.user.email, password: 'ChangedSecret!123' }).expect(201);
});

test('provider registration is pending and cannot browse medical records or scan QR', async () => {
  const patient = await register(); const hospital = await register({ role: 'HOSPITAL' });
  expect(hospital.user.status).toBe('PENDING_VERIFICATION');
  await api.get(`/api/patients/${patient.user.id}/emergency-info`).set(auth(hospital.accessToken)).expect(403);
  const profile = await api.get('/api/patients/me').set(auth(patient.accessToken)).expect(200);
  await api.post('/api/patients/qr/lookup').set(auth(hospital.accessToken)).send({ healthQrToken: profile.body.healthQrToken }).expect(403);
});

test('hospital owner can create a profile and persist readiness and bed counts only for their own record', async () => {
  const hospitalAccount = await register({ role: 'HOSPITAL' });
  const otherHospital = await register({ role: 'HOSPITAL' });
  const patient = await register();
  const created = await api.post('/api/hospitals').set(auth(hospitalAccount.accessToken)).send({
    name: 'Synthetic Community Hospital', address: 'Synthetic Road, Noida', phone: '+919999999991',
    lat: 28.57, lng: 77.32, totalBeds: 25, availableBeds: 8, icuTotal: 5, icuAvailable: 2,
  }).expect(201);
  const hospitalId = created.body._id;

  const emergency = await api.post('/api/emergencies').set(auth(patient.accessToken))
    .send({ category: 'OTHER', lat: 28.57, lng: 77.32 }).expect(201);
  expect(emergency.body.status).toBe('MATCHING');
  expect(emergency.body.selectedHospitalId).toBeUndefined();
  expect(emergency.body.matchedHospitals[0].isDispatchEligible).toBe(false);
  await api.post(`/api/emergencies/${emergency.body._id}/select-hospital`).set(auth(patient.accessToken))
    .send({ hospitalId }).expect(400);

  const mine = await api.get('/api/hospitals/mine').set(auth(hospitalAccount.accessToken)).expect(200);
  expect(mine.body).toHaveLength(1);
  expect(mine.body[0]._id).toBe(hospitalId);

  await api.patch(`/api/hospitals/${hospitalId}/readiness`).set(auth(hospitalAccount.accessToken))
    .send({ emergencyReady: true, acceptingEmergencies: true }).expect(200);
  const beds = await api.patch(`/api/hospitals/${hospitalId}/beds`).set(auth(hospitalAccount.accessToken))
    .send({ totalBeds: 30, availableBeds: 12, icuTotal: 6, icuAvailable: 3 }).expect(200);
  expect(beds.body).toMatchObject({ emergencyReady: true, acceptingEmergencies: true, totalBeds: 30, availableBeds: 12, icuTotal: 6, icuAvailable: 3 });

  await api.patch(`/api/hospitals/${hospitalId}/readiness`).set(auth(otherHospital.accessToken))
    .send({ emergencyReady: false }).expect(403);
  const { getModelToken } = require('@nestjs/mongoose');
  const hospitalModel = stack.services.hospital.get(getModelToken('Hospital'));
  await hospitalModel.deleteOne({ _id: hospitalId });
});

test('ambulance owner can load and update owned vehicle availability while trips use the mine route', async () => {
  const provider = await register({ role: 'AMBULANCE' });
  const otherProvider = await register({ role: 'AMBULANCE' });
  const created = await api.post('/api/ambulances').set(auth(provider.accessToken)).send({
    providerName: 'Synthetic Ambulance Provider', driverName: 'Synthetic Driver', driverPhone: '+919999999992',
    vehicleNumber: 'SYN-AMB-002', vehicleType: 'BLS', lat: 28.57, lng: 77.32,
  }).expect(201);
  const ambulanceId = created.body._id;

  const mine = await api.get('/api/ambulances/mine').set(auth(provider.accessToken)).expect(200);
  expect(mine.body).toHaveLength(1);
  expect(mine.body[0]._id).toBe(ambulanceId);
  const trips = await api.get('/api/ambulances/trips/mine').set(auth(provider.accessToken)).expect(200);
  expect(trips.body).toEqual([]);

  const available = await api.patch(`/api/ambulances/${ambulanceId}/availability`).set(auth(provider.accessToken))
    .send({ driverAvailable: true, vehicleAvailable: true }).expect(200);
  expect(available.body).toMatchObject({ driverAvailable: true, vehicleAvailable: true });
  await api.patch(`/api/ambulances/${ambulanceId}/availability`).set(auth(otherProvider.accessToken))
    .send({ driverAvailable: false, vehicleAvailable: false }).expect(403);

  const { getModelToken } = require('@nestjs/mongoose');
  const ambulanceModel = stack.services.ambulance.get(getModelToken('Ambulance'));
  await ambulanceModel.deleteOne({ _id: ambulanceId });
});

test('admin verification queues list pending provider entities and approve with the verification DTO', async () => {
  const { IdentityService } = require('../services/identity-service/dist/identity.service.js');
  await stack.identity.get(IdentityService).provisionAdmin({ name: 'Verification Admin', email: 'verification-admin@example.test', password });
  const admin = await api.post('/api/auth/login').send({ email: 'verification-admin@example.test', password }).expect(201);
  const patient = await register();
  const hospitalAccount = await register({ role: 'HOSPITAL' });
  const ambulanceAccount = await register({ role: 'AMBULANCE' });

  const hospital = await api.post('/api/hospitals').set(auth(hospitalAccount.accessToken)).send({
    name: 'Synthetic Verification Hospital', address: 'Synthetic Road, Noida', phone: '+919999999993',
    lat: 28.57, lng: 77.32,
  }).expect(201);
  const ambulance = await api.post('/api/ambulances').set(auth(ambulanceAccount.accessToken)).send({
    providerName: 'Synthetic Verification Provider', driverName: 'Synthetic Driver', driverPhone: '+919999999994',
    vehicleNumber: 'SYN-AMB-004', vehicleType: 'BLS', lat: 28.57, lng: 77.32,
  }).expect(201);

  await api.get('/api/admin/hospitals?verificationStatus=PENDING&limit=5').set(auth(admin.body.accessToken))
    .expect(200).expect(response => expect(response.body.items.map((item) => item._id)).toContain(hospital.body._id));
  await api.get('/api/admin/ambulances?verificationStatus=PENDING&limit=5').set(auth(admin.body.accessToken))
    .expect(200).expect(response => expect(response.body.items.map((item) => item._id)).toContain(ambulance.body._id));
  await api.get('/api/admin/doctors?verificationStatus=PENDING&limit=5').set(auth(patient.accessToken)).expect(403);
  await api.get('/api/admin/blood-banks?verificationStatus=PENDING&limit=5').set(auth(admin.body.accessToken)).expect(200);

  await api.patch(`/api/admin/hospitals/${hospital.body._id}/verify`).set(auth(admin.body.accessToken))
    .send({ verificationStatus: 'VERIFIED' }).expect(200);
  const verified = await api.get('/api/admin/hospitals?verificationStatus=VERIFIED&limit=5').set(auth(admin.body.accessToken)).expect(200);
  expect(verified.body.items.map((item) => item._id)).toContain(hospital.body._id);
  const dashboard = await api.get('/api/admin/dashboard').set(auth(admin.body.accessToken)).expect(200);
  expect(dashboard.body.metrics.totalUsers).toBeGreaterThan(0);

  const { getModelToken } = require('@nestjs/mongoose');
  await stack.services.hospital.get(getModelToken('Hospital')).deleteOne({ _id: hospital.body._id });
  await stack.services.ambulance.get(getModelToken('Ambulance')).deleteOne({ _id: ambulance.body._id });
});

test('OPD booking validates published slots, prevents concurrent double booking, and releases cancellation', async () => {
  const hospitalAccount = await register({ role: 'HOSPITAL' });
  const doctorAccount = await register({ role: 'DOCTOR' });
  const patient = await register();
  const otherPatient = await register();
  const hospital = await api.post('/api/hospitals').set(auth(hospitalAccount.accessToken)).send({
    name: 'Synthetic OPD Hospital', address: 'Synthetic Clinic Road', phone: '+919999999996', lat: 28.57, lng: 77.32,
  }).expect(201);

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const today = new Date();
  const tomorrow = new Date(today.getTime());
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const scheduledDate = tomorrow.toISOString().slice(0, 10);
  const weekday = dayNames[tomorrow.getUTCDay()];
  const doctor = await api.post('/api/doctors').set(auth(doctorAccount.accessToken)).send({
    name: 'Synthetic OPD Doctor', qualification: 'MBBS', speciality: 'General Medicine',
    registrationNumber: `SYN-REG-${Date.now()}`, hospitalId: hospital.body._id, hospitalName: hospital.body.name,
    opdSchedule: [{ day: weekday, startTime: '09:00', endTime: '10:00', slotDurationMinutes: 15 }],
    availableForOpd: true,
  }).expect(201);
  const { getModelToken } = require('@nestjs/mongoose');
  const doctorModel = stack.services.doctor.get(getModelToken('Doctor'));
  const appointmentModel = stack.services.doctor.get(getModelToken('Appointment'));
  await Promise.all([doctorModel.init(), appointmentModel.init()]);
  await doctorModel.updateOne({ _id: doctor.body._id }, { $set: { verificationStatus: 'VERIFIED', dataSource: 'VERIFIED' } });

  await api.post('/api/appointments').set(auth(patient.accessToken)).send({
    doctorId: doctor.body._id, scheduledDate, timeSlot: '10:00',
  }).expect(400);
  const payload = { doctorId: doctor.body._id, scheduledDate, timeSlot: '09:00', reason: 'Synthetic checkup' };
  const concurrent = await Promise.all([
    api.post('/api/appointments').set(auth(patient.accessToken)).send(payload),
    api.post('/api/appointments').set(auth(patient.accessToken)).send(payload),
  ]);
  expect(concurrent.map(response => response.status).sort()).toEqual([201, 409]);

  const firstAppointment = concurrent.find(response => response.status === 201).body;
  const listed = await api.get('/api/appointments/my').set(auth(patient.accessToken)).expect(200);
  expect(listed.body).toHaveLength(1);
  await api.patch(`/api/appointments/${firstAppointment._id}/status`).set(auth(otherPatient.accessToken))
    .send({ status: 'CANCELLED' }).expect(403);
  await api.patch(`/api/appointments/${firstAppointment._id}/status`).set(auth(patient.accessToken))
    .send({ status: 'CONFIRMED' }).expect(403);
  await api.patch(`/api/appointments/${firstAppointment._id}/status`).set(auth(patient.accessToken))
    .send({ status: 'CANCELLED' }).expect(200);
  await api.post('/api/appointments').set(auth(patient.accessToken)).send(payload).expect(201);

  await appointmentModel.deleteMany({ doctorId: doctor.body._id });
  await doctorModel.deleteOne({ _id: doctor.body._id });
  await stack.services.hospital.get(getModelToken('Hospital')).deleteOne({ _id: hospital.body._id });
});

test('admin suspension immediately revokes sessions and restoration permits a fresh login', async () => {
  const { IdentityService } = require('../services/identity-service/dist/identity.service.js');
  const identity = stack.identity.get(IdentityService);
  await identity.provisionAdmin({ name: 'Test Admin', email: 'admin@example.test', password });
  const admin = await api.post('/api/auth/login').send({ email: 'admin@example.test', password }).expect(201);
  const account = await register();
  await api.get('/api/admin/users').set(auth(admin.body.accessToken)).expect(200);
  await api.patch(`/api/admin/users/${account.user.id}/status`).set(auth(admin.body.accessToken)).send({ status: 'SUSPENDED' }).expect(200);
  await api.get('/api/auth/me').set(auth(account.accessToken)).expect(401);
  await api.post('/api/auth/login').send({ email: account.user.email, password }).expect(403);
  await api.patch(`/api/admin/users/${account.user.id}/status`).set(auth(admin.body.accessToken)).send({ status: 'ACTIVE' }).expect(200);
  await api.post('/api/auth/login').send({ email: account.user.email, password }).expect(201);
});

test('SOS supports manual addresses without false coordinates and enforces patient ownership', async () => {
  const patient = await register(); const other = await register();
  const response = await api.post('/api/emergencies').set(auth(patient.accessToken)).send({ category: 'BLEEDING', address: 'Synthetic Building, Sector 1, Noida', transportMode: 'AMBULANCE' }).expect(201);
  expect(response.body.patientLocation.lat).toBeUndefined();
  expect(response.body.patientLocation.lng).toBeUndefined();
  expect(response.body.status).toBe('MATCHING');
  expect(response.body.assignedAmbulanceId).toBeUndefined();
  await api.get(`/api/emergencies/${response.body._id}`).set(auth(other.accessToken)).expect(403);
  await api.patch(`/api/emergencies/${response.body._id}/status`).set(auth(other.accessToken)).send({ status: 'CANCELLED' }).expect(403);
  await api.patch(`/api/emergencies/${response.body._id}/status`).set(auth(patient.accessToken)).send({ status: 'COMPLETED' }).expect(403);
  const cancelled = await api.patch(`/api/emergencies/${response.body._id}/status`).set(auth(patient.accessToken)).send({ status: 'CANCELLED' }).expect(200);
  expect(cancelled.body.status).toBe('CANCELLED');
  expect(cancelled.body.timeline).toHaveLength(2);
  await api.post('/api/emergencies').set(auth(patient.accessToken)).send({ category: 'OTHER' }).expect(400);
  await api.post('/api/emergencies').set(auth(patient.accessToken)).send({ category: 'OTHER', lat: 28 }).expect(400);
  await api.post('/api/emergencies').set(auth(patient.accessToken)).send({ category: 'OTHER', lat: 99, lng: 77 }).expect(400);
});

test('GPS SOS stores exact coordinates and reports no matching hospital honestly', async () => {
  const patient = await register();
  const response = await api.post('/api/emergencies').set(auth(patient.accessToken)).send({ category: 'OTHER', lat: 28.57, lng: 77.32 }).expect(201);
  expect(response.body.patientLocation).toMatchObject({ lat: 28.57, lng: 77.32 });
  expect(response.body.matchedHospitals).toEqual([]);
  expect(response.body.status).toBe('MATCHING');
});

test('QR consent, regeneration and audited authorized access use persisted data', async () => {
  const patient = await register(); const hospital = await register({ role: 'HOSPITAL' });
  await stack.users.updateOne({ _id: hospital.user.id }, { $set: { status: 'ACTIVE' } });
  const profile = await api.get('/api/patients/me').set(auth(patient.accessToken)).expect(200);
  const token = profile.body.healthQrToken;
  expect(token.length).toBeGreaterThan(60);
  await api.post('/api/patients/qr/lookup').set(auth(hospital.accessToken)).send({ healthQrToken: token }).expect(403);
  await api.put('/api/patients/me/consent').set(auth(patient.accessToken)).send({ allowQrEmergencyLookup: true }).expect(200);
  await api.post('/api/patients/qr/lookup').set(auth(hospital.accessToken)).send({ healthQrToken: token }).expect(201);
  const { getModelToken } = require('@nestjs/mongoose');
  const audit = stack.notification.get(getModelToken('AuditLog'));
  expect(await audit.countDocuments({ action: 'PATIENT_QR_SCANNED', actorId: hospital.user.id })).toBe(1);
  const next = await api.post('/api/patients/me/qr/regenerate').set(auth(patient.accessToken)).expect(201);
  expect(next.body.healthQrToken).not.toBe(token);
  await api.post('/api/patients/qr/lookup').set(auth(hospital.accessToken)).send({ healthQrToken: token }).expect(404);
  await api.put('/api/patients/me/consent').set(auth(patient.accessToken)).send({ allowQrEmergencyLookup: false }).expect(200);
  await api.post('/api/patients/qr/lookup').set(auth(hospital.accessToken)).send({ healthQrToken: next.body.healthQrToken }).expect(403);
});
