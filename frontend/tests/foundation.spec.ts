import { test, expect, type Page } from '@playwright/test';
const password = 'BrowserTest!234';
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;
async function signup(page: Page, name: string, role = 'PATIENT') {
  const id = unique();
  const email = `browser${id}@example.test`;
  const phone = `98${id.slice(-8)}`;
  await page.goto(`/register?role=${role}`);
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.getByLabel('Mobile number').fill(phone);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="confirmPassword"]').fill(password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${role === 'DOCTOR' ? 'account' : role === 'GUARDIAN' ? 'patient' : role.toLowerCase()}$`));
  return { email, phone };
}

test('provider and guardian registrations land on their protected routes', async ({ page }) => {
  for (const role of ['HOSPITAL', 'AMBULANCE', 'DOCTOR', 'GUARDIAN']) {
    await signup(page, `Test ${role}`, role);
    await page.goto('/account');
    await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
    await expect(page.getByText(new RegExp(`· ${role} ·`))).toBeVisible();
    if (role !== 'GUARDIAN') await expect(page.getByText(/Your provider account is awaiting/)).toBeVisible();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
  }
});

test('admin user management can suspend and restore a database account', async ({ page }) => {
  const account = await signup(page, 'User For Admin Review');
  await page.goto('/account');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill('browser-admin@example.test');
  await page.locator('input[name="password"]').fill('BrowserAdmin!234');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/admin/users');
  await page.getByPlaceholder('Search by name or email…').fill(account.email);
  const row = page.getByRole('row').filter({ hasText: account.email });
  await expect(row).toContainText('ACTIVE');
  page.once('dialog', dialog => dialog.accept());
  await row.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(row).toContainText('SUSPENDED');
  page.once('dialog', dialog => dialog.accept());
  await row.getByRole('button', { name: 'Activate', exact: true }).click();
  await expect(row).toContainText('ACTIVE');
});

test('hospital readiness and notified emergency response persist through the portal', async ({ page, browser }) => {
  await signup(page, 'Synthetic Hospital Operator', 'HOSPITAL');
  const hospitalToken = await page.evaluate(() => localStorage.getItem('sahaye_token'));
  expect(hospitalToken).toBeTruthy();

  const hospitalResponse = await page.request.post('http://127.0.0.1:3000/api/hospitals', {
    headers: { Authorization: `Bearer ${hospitalToken}` },
    data: {
      name: 'Synthetic Community Hospital', address: 'Synthetic Road, Noida', phone: '+919999999991',
      lat: 28.57, lng: 77.32, specialities: ['General Medicine'],
      totalBeds: 25, availableBeds: 8, icuTotal: 5, icuAvailable: 2,
    },
  });
  expect(hospitalResponse.ok()).toBeTruthy();
  const hospital = await hospitalResponse.json();

  const ambulanceContext = await browser.newContext({ baseURL: 'http://127.0.0.1:3000' });
  const ambulancePage = await ambulanceContext.newPage();
  await signup(ambulancePage, 'Synthetic Ambulance Operator', 'AMBULANCE');
  const ambulanceToken = await ambulancePage.evaluate(() => localStorage.getItem('sahaye_token'));
  const ambulanceResponse = await ambulancePage.request.post('http://127.0.0.1:3000/api/ambulances', {
    headers: { Authorization: `Bearer ${ambulanceToken}` },
    data: {
      providerName: 'Synthetic Ambulance Provider', driverName: 'Synthetic Driver', driverPhone: '+919999999992',
      vehicleNumber: 'SYN-AMB-003', vehicleType: 'BLS', equipment: ['First aid kit'], lat: 28.57, lng: 77.32,
    },
  });
  expect(ambulanceResponse.ok()).toBeTruthy();
  const ambulance = await ambulanceResponse.json();

  const adminLogin = await page.request.post('http://127.0.0.1:3000/api/auth/login', {
    data: { email: 'browser-admin@example.test', password: 'BrowserAdmin!234' },
  });
  const admin = await adminLogin.json();
  const verification = await page.request.patch(`http://127.0.0.1:3000/api/admin/hospitals/${hospital._id}/verify`, {
    headers: { Authorization: `Bearer ${admin.accessToken}` },
    data: { verificationStatus: 'VERIFIED' },
  });
  expect(verification.ok()).toBeTruthy();
  const ambulanceVerification = await page.request.patch(`http://127.0.0.1:3000/api/admin/ambulances/${ambulance._id}/verify`, {
    headers: { Authorization: `Bearer ${admin.accessToken}` },
    data: { verificationStatus: 'VERIFIED' },
  });
  expect(ambulanceVerification.ok()).toBeTruthy();

  await page.goto('/hospital/readiness');
  await page.getByRole('button', { name: 'Mark open' }).click();
  await expect(page.getByText('OPEN — Accepting emergency requests')).toBeVisible();
  await page.getByLabel('Total beds').fill('30');
  await page.getByLabel('Available beds').fill('12');
  await page.getByLabel('Total ICU beds').fill('6');
  await page.getByLabel('Available ICU beds').fill('3');
  await page.getByRole('button', { name: 'Update bed counts' }).click();
  await expect(page.getByText('Bed counts updated.', { exact: true })).toBeVisible();

  const savedHospitals = await page.request.get('http://127.0.0.1:3000/api/hospitals/mine', {
    headers: { Authorization: `Bearer ${hospitalToken}` },
  });
  const savedRecords = await savedHospitals.json();
  expect(savedRecords[0]).toMatchObject({
    _id: hospital._id, emergencyReady: true, acceptingEmergencies: true,
    totalBeds: 30, availableBeds: 12, icuTotal: 6, icuAvailable: 3,
  });

  await ambulancePage.goto('/ambulance');
  await ambulancePage.getByRole('button', { name: 'Go online' }).click();
  await expect(ambulancePage.getByText('AVAILABLE', { exact: true })).toBeVisible();

  const patientContext = await browser.newContext({ baseURL: 'http://127.0.0.1:3000' });
  const patientPage = await patientContext.newPage();
  await signup(patientPage, 'Synthetic Emergency Patient');
  const patientToken = await patientPage.evaluate(() => localStorage.getItem('sahaye_token'));
  const emergencyResponse = await patientPage.request.post('http://127.0.0.1:3000/api/emergencies', {
    headers: { Authorization: `Bearer ${patientToken}` },
    data: { category: 'OTHER', lat: 28.57, lng: 77.32 },
  });
  expect(emergencyResponse.ok()).toBeTruthy();
  const emergency = await emergencyResponse.json();
  expect(emergency.status).toBe('HOSPITAL_NOTIFIED');
  expect(emergency.selectedHospitalId).toBe(hospital._id);

  await page.goto('/hospital');
  await expect(page.getByRole('heading', { name: 'New emergency requests (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page.getByText('Emergency accepted.', { exact: true })).toBeVisible();
  await expect(page.getByText('HOSPITAL_ACCEPTED', { exact: true })).toBeVisible();
  const assignment = await patientPage.request.post(`http://127.0.0.1:3000/api/emergencies/${emergency._id}/assign-ambulance`, {
    headers: { Authorization: `Bearer ${patientToken}` },
    data: { ambulanceId: ambulance._id },
  });
  expect(assignment.ok()).toBeTruthy();
  await ambulancePage.goto('/ambulance');
  await expect(ambulancePage.getByRole('heading', { name: 'New trip requests (1)' })).toBeVisible();
  await ambulancePage.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(ambulancePage.getByText('Trip accepted.', { exact: true })).toBeVisible();
  await ambulancePage.getByRole('button', { name: 'En route to pickup' }).click();
  await expect(ambulancePage.getByText('EN_ROUTE_PICKUP', { exact: true })).toBeVisible();

  const hospitalOffline = await page.request.patch(`http://127.0.0.1:3000/api/hospitals/${hospital._id}/readiness`, {
    headers: { Authorization: `Bearer ${hospitalToken}` },
    data: { emergencyReady: false, acceptingEmergencies: false },
  });
  expect(hospitalOffline.ok()).toBeTruthy();
  const ambulanceOffline = await ambulancePage.request.patch(`http://127.0.0.1:3000/api/ambulances/${ambulance._id}/availability`, {
    headers: { Authorization: `Bearer ${ambulanceToken}` },
    data: { driverAvailable: false, vehicleAvailable: false },
  });
  expect(ambulanceOffline.ok()).toBeTruthy();
  await patientContext.close();
  await ambulanceContext.close();
});

test('admin dashboard lists and verifies a pending hospital entity', async ({ page }) => {
  await signup(page, 'Synthetic Pending Hospital Operator', 'HOSPITAL');
  const providerToken = await page.evaluate(() => localStorage.getItem('sahaye_token'));
  const created = await page.request.post('http://127.0.0.1:3000/api/hospitals', {
    headers: { Authorization: `Bearer ${providerToken}` },
    data: {
      name: 'Synthetic Queue Hospital', address: 'Synthetic Review Road, Noida', phone: '+919999999995',
      lat: 28.57, lng: 77.32,
    },
  });
  expect(created.ok()).toBeTruthy();
  const hospital = await created.json();

  await page.goto('/account');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill('browser-admin@example.test');
  await page.locator('input[name="password"]').fill('BrowserAdmin!234');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Hospitals pending verification (1)' })).toBeVisible();
  const pendingHospital = page.locator('.card').filter({ hasText: 'Synthetic Queue Hospital' });
  await expect(pendingHospital).toBeVisible();
  await pendingHospital.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Verification updated', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hospitals pending verification (0)' })).toBeVisible();

  const adminToken = await page.evaluate(() => localStorage.getItem('sahaye_token'));
  const verified = await page.request.get(`http://127.0.0.1:3000/api/admin/hospitals?verificationStatus=VERIFIED&limit=100`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  expect((await verified.json()).items.map((item: { _id: string }) => item._id)).toContain(hospital._id);
});

test('patient requests a published OPD slot and cancels it from appointment history', async ({ page, browser }) => {
  await signup(page, 'Synthetic OPD Hospital Operator', 'HOSPITAL');
  const hospitalToken = await page.evaluate(() => localStorage.getItem('sahaye_token'));
  const hospitalResponse = await page.request.post('http://127.0.0.1:3000/api/hospitals', {
    headers: { Authorization: `Bearer ${hospitalToken}` },
    data: { name: 'Synthetic OPD Hospital', address: 'Synthetic Clinic Road', phone: '+919999999996', lat: 28.57, lng: 77.32 },
  });
  expect(hospitalResponse.ok()).toBeTruthy();
  const hospital = await hospitalResponse.json();

  const adminLogin = await page.request.post('http://127.0.0.1:3000/api/auth/login', {
    data: { email: 'browser-admin@example.test', password: 'BrowserAdmin!234' },
  });
  const admin = await adminLogin.json();
  const hospitalVerification = await page.request.patch(`http://127.0.0.1:3000/api/admin/hospitals/${hospital._id}/verify`, {
    headers: { Authorization: `Bearer ${admin.accessToken}` }, data: { verificationStatus: 'VERIFIED' },
  });
  expect(hospitalVerification.ok()).toBeTruthy();

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const appointmentDate = new Date();
  appointmentDate.setUTCDate(appointmentDate.getUTCDate() + 1);
  const scheduledDate = appointmentDate.toISOString().slice(0, 10);
  const weekday = dayNames[appointmentDate.getUTCDay()];
  const doctorContext = await browser.newContext({ baseURL: 'http://127.0.0.1:3000' });
  const doctorPage = await doctorContext.newPage();
  await signup(doctorPage, 'Synthetic OPD Doctor', 'DOCTOR');
  const doctorToken = await doctorPage.evaluate(() => localStorage.getItem('sahaye_token'));
  const doctorResponse = await doctorPage.request.post('http://127.0.0.1:3000/api/doctors', {
    headers: { Authorization: `Bearer ${doctorToken}` },
    data: {
      name: 'Synthetic OPD Doctor', qualification: 'MBBS', speciality: 'General Medicine',
      registrationNumber: `BROWSER-OPD-${Date.now()}`, hospitalId: hospital._id, hospitalName: hospital.name,
      opdSchedule: [{ day: weekday, startTime: '09:00', endTime: '10:00', slotDurationMinutes: 15 }], availableForOpd: true,
    },
  });
  expect(doctorResponse.ok()).toBeTruthy();
  const doctor = await doctorResponse.json();
  const doctorVerification = await page.request.patch(`http://127.0.0.1:3000/api/admin/doctors/${doctor._id}/verify`, {
    headers: { Authorization: `Bearer ${admin.accessToken}` }, data: { verificationStatus: 'VERIFIED' },
  });
  expect(doctorVerification.ok()).toBeTruthy();

  const patientContext = await browser.newContext({ baseURL: 'http://127.0.0.1:3000' });
  const patientPage = await patientContext.newPage();
  await signup(patientPage, 'Synthetic OPD Patient');
  await patientPage.goto('/patient/doctors');
  const doctorCard = patientPage.locator('.card').filter({ hasText: 'Synthetic OPD Doctor' });
  await expect(doctorCard).toBeVisible();
  await doctorCard.getByRole('button', { name: 'Book appointment' }).click();
  await patientPage.locator('#appointment-date').fill(scheduledDate);
  await patientPage.locator('#appointment-time').selectOption('09:00');
  await patientPage.locator('#appointment-reason').fill('Synthetic demonstration booking');
  await patientPage.getByRole('button', { name: 'Request appointment' }).click();
  await expect(patientPage.getByText('Appointment request submitted.', { exact: true })).toBeVisible();
  await patientPage.getByRole('link', { name: 'My appointments', exact: true }).click();
  const appointmentCard = patientPage.locator('article').filter({ hasText: 'Synthetic OPD Doctor' });
  await expect(appointmentCard).toContainText('REQUESTED');
  await expect(appointmentCard).toContainText(scheduledDate);
  patientPage.once('dialog', dialog => dialog.accept());
  await appointmentCard.getByRole('button', { name: 'Cancel' }).click();
  await expect(patientPage.getByText('Appointment cancelled.', { exact: true })).toBeVisible();
  await expect(appointmentCard).toContainText('CANCELLED');
  await patientContext.close();
  await doctorContext.close();
});

async function signin(page: Page, email: string, pass = password) {
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill(email);
  await page.locator('input[name="password"]').fill(pass);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/patient$/);
}

test('signup, profile/contact persistence, account edit, mobile login and password change', async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', err => runtimeErrors.push(err.message));
  const account = await signup(page, 'Browser Patient');
  await page.getByRole('link', { name: 'My Profile', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Scannable Health QR identifier' })).toBeVisible();
  await expect(page.locator('input[name="name"]')).toHaveValue('Browser Patient');
  await page.locator('input[name="name"]').fill('Updated Medical Name');
  await page.locator('input[name="existingConditions"]').fill('Synthetic condition');
  await page.getByRole('button', { name: 'Add emergency contact' }).click();
  await page.locator('input[name="emergencyContacts.0.name"]').fill('Test Sibling');
  await page.locator('input[name="emergencyContacts.0.relationship"]').fill('Sibling');
  await page.locator('input[name="emergencyContacts.0.phone"]').fill('+919999999999');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile updated!', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('input[name="name"]')).toHaveValue('Updated Medical Name');
  await expect(page.locator('input[name="emergencyContacts.0.name"]')).toHaveValue('Test Sibling');
  await page.getByRole('link', { name: 'Account settings' }).click();
  await page.getByLabel('Full name', { exact: true }).fill('Updated Account Name');
  await page.getByRole('button', { name: 'Save account' }).click();
  await expect(page.getByText('Account saved.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await signin(page, account.phone);
  await expect(page.getByRole('heading', { name: /Hello, Updated/ })).toBeVisible();
  await page.goto('/account');
  await page.getByLabel('Current password', { exact: true }).fill(password);
  await page.getByLabel('New password', { exact: true }).fill('NewBrowserPass!234');
  await page.getByLabel('Confirm new password', { exact: true }).fill('NewBrowserPass!234');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await signin(page, account.email, 'NewBrowserPass!234');
  expect(runtimeErrors).toEqual([]);
});

test('logout clears patient cache; next account sees only its own profile', async ({ page }) => {
  await signup(page, 'First Account');
  await page.goto('/patient/profile');
  await expect(page.locator('input[name="name"]')).toHaveValue('First Account');
  await page.locator('input[name="allergies"]').fill('PRIVATE-FIRST-ACCOUNT');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile updated!', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Sign out/i }).click();
  await signup(page, 'Second Account');
  await page.goto('/patient/profile');
  await expect(page.locator('input[name="name"]')).toHaveValue('Second Account');
  await expect(page.locator('input[name="allergies"]')).toHaveValue('');
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/unauthorized$/);
});

test('mobile viewport and protected deep links; bad login remains on the form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/patient/profile');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await page.getByLabel('Email or mobile number').fill('missing@example.test');
  await page.locator('input[name="password"]').fill('WrongPass!234');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByText('Please accept the terms and privacy notice', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/mobile-signup.png', fullPage: true });
});

for (const granted of [false, true]) {
  test(`SOS location ${granted ? 'granted' : 'denied with manual fallback'} creates a real request`, async ({ page, context }) => {
    await signup(page, 'SOS Test Patient');
    if (granted) {
      await context.grantPermissions(['geolocation']);
      await context.setGeolocation({ latitude: 28.57, longitude: 77.32 });
    } else {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (_success: unknown, failure: (err: { message: string }) => void) => failure({ message: 'Permission denied' }) } });
      });
    }
    await page.goto('/patient/sos');
    await page.getByRole('button', { name: /Injury \/ Bleeding/ }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Share my location', exact: true }).click();
    if (!granted) {
      await expect(page.getByRole('heading', { name: 'Share your location' })).toBeVisible();
      await page.getByLabel('Manual pickup address').fill('Synthetic pickup, Sector 1, Noida');
      await page.getByRole('button', { name: 'Use this address' }).click();
    }
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: /Submit Emergency/ }).click();
    await expect(page.getByRole('heading', { name: 'SOS request saved' })).toBeVisible();
    await page.getByRole('button', { name: 'Track status' }).click();
    await expect(page.getByText('No accepted ambulance confirmed', { exact: false })).toBeVisible();
    await expect(page.getByText('No suitable hospital assigned', { exact: false })).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Cancel request' }).click();
    await expect(page.getByText('Status: CANCELLED', { exact: false })).toBeVisible();
  });
}
