import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Put,
  Param,
  Patch,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import {
  AuthUser,
  Public,
  Role,
  Roles,
  getInternalSecret,
  safeEqual,
} from '@sahaye/common';
import { ProxyService } from './proxy.service';
import { RealtimeGateway } from './realtime.gateway';

@ApiTags('Gateway')
@Controller()
export class GatewayController {
  constructor(
    private readonly proxy: ProxyService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ---------------- HEALTH ----------------
  @Public()
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'api-gateway',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get('health/services')
  healthServices() {
    return this.proxy.checkAllServicesHealth();
  }

  // ---------------- INTERNAL REALTIME PUSH ----------------
  @Public()
  @Post('internal/realtime/emit')
  async emitRealtime(
    @Headers('x-internal-service-secret') secret: string,
    @Body()
    body: {
      userIds?: string[];
      roles?: string[];
      event: string;
      data: Record<string, unknown>;
    },
  ) {
    if (!secret || !safeEqual(secret, getInternalSecret())) {
      throw new UnauthorizedException('Invalid internal secret');
    }
    await this.realtime.emitToTargets(body);
    return { emitted: true };
  }

  // ---------------- AUTH (IDENTITY SERVICE) ----------------
  @Public()
  @Post('auth/register')
  @Throttle({ default: { limit: Number(process.env.AUTH_RATE_LIMIT_PER_MIN || 10), ttl: 60000 } })
  register(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/register', req, body);
  }

  @Public()
  @Post('auth/login')
  @Throttle({ default: { limit: Number(process.env.AUTH_RATE_LIMIT_PER_MIN || 10), ttl: 60000 } })
  login(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/login', req, body);
  }

  @Public()
  @Post('auth/refresh')
  refresh(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/refresh', req, body);
  }

  @Public()
  @Post('auth/logout')
  logout(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/logout', req, body);
  }

  @Public()
  @Post('auth/verify-email')
  verifyEmail(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/verify-email', req, body);
  }

  @Public()
  @Post('auth/forgot-password')
  @Throttle({ default: { limit: Number(process.env.AUTH_RATE_LIMIT_PER_MIN || 10), ttl: 60000 } })
  forgotPassword(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/forgot-password', req, body);
  }

  @Public()
  @Post('auth/reset-password')
  @Throttle({ default: { limit: Number(process.env.AUTH_RATE_LIMIT_PER_MIN || 10), ttl: 60000 } })
  resetPassword(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/reset-password', req, body);
  }

  @ApiBearerAuth()
  @Get('auth/me')
  me(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.identity, 'GET', '/auth/me', req);
  }

  // ---------------- PATIENTS ----------------
  @ApiBearerAuth()
  @Patch('auth/me')
  updateMe(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'PATCH', '/auth/me', req, body);
  }

  @ApiBearerAuth()
  @Post('auth/change-password')
  @Throttle({ default: { limit: Number(process.env.AUTH_RATE_LIMIT_PER_MIN || 10), ttl: 60000 } })
  changePassword(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'POST', '/auth/change-password', req, body);
  }

  @ApiBearerAuth()
  @Get('patients/me')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.ADMIN)
  getPatientMe(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.patient, 'GET', '/patients/me', req);
  }

  @ApiBearerAuth()
  @Put('patients/me')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  updatePatientMe(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.patient, 'PUT', '/patients/me', req, body);
  }

  @ApiBearerAuth()
  @Put('patients/me/consent')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  updatePatientConsent(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.patient, 'PUT', '/patients/me/consent', req, body);
  }

  @ApiBearerAuth()
  @Post('patients/me/qr/regenerate')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  regenerateQr(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.patient, 'POST', '/patients/me/qr/regenerate', req);
  }

  @ApiBearerAuth()
  @Get('patients/:id/emergency-info')
  getPatientEmergencyInfo(@Req() req: Request, @Param('id') id: string) {
    return this.proxy.forward(this.proxy.urls.patient, 'GET', `/patients/${id}/emergency-info`, req);
  }

  @ApiBearerAuth()
  @Post('patients/qr/lookup')
  @Roles(Role.HOSPITAL, Role.DOCTOR, Role.AMBULANCE, Role.ADMIN)
  qrLookup(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.patient, 'POST', '/patients/qr/lookup', req, body);
  }

  // ---------------- EMERGENCIES ----------------
  @ApiBearerAuth()
  @Post('emergencies')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.ADMIN)
  createEmergency(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.emergency, 'POST', '/emergencies', req, body);
  }

  @ApiBearerAuth()
  @Get('emergencies/my')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  myEmergencies(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.emergency, 'GET', '/emergencies/my', req);
  }

  @ApiBearerAuth()
  @Get('emergencies/hospital')
  @Roles(Role.HOSPITAL, Role.DOCTOR, Role.ADMIN)
  hospitalEmergencies(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.emergency, 'GET', '/emergencies/hospital', req);
  }

  @ApiBearerAuth()
  @Get('emergencies/ambulance')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  ambulanceEmergencies(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.emergency, 'GET', '/emergencies/ambulance', req);
  }

  @ApiBearerAuth()
  @Get('emergencies/:id')
  getEmergency(@Req() req: Request, @Param('id') id: string) {
    return this.proxy.forward(this.proxy.urls.emergency, 'GET', `/emergencies/${id}`, req);
  }

  @ApiBearerAuth()
  @Post('emergencies/:id/select-hospital')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.ADMIN)
  selectEmergencyHospital(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.emergency, 'POST', `/emergencies/${id}/select-hospital`, req, body);
  }

  @ApiBearerAuth()
  @Post('emergencies/:id/hospital-response')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  hospitalEmergencyResponse(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.emergency, 'POST', `/emergencies/${id}/hospital-response`, req, body);
  }

  @ApiBearerAuth()
  @Post('emergencies/:id/assign-ambulance')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.HOSPITAL, Role.ADMIN)
  assignAmbulance(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.emergency, 'POST', `/emergencies/${id}/assign-ambulance`, req, body);
  }

  @ApiBearerAuth()
  @Post('emergencies/:id/ambulance-response')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  ambulanceResponse(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.emergency, 'POST', `/emergencies/${id}/ambulance-response`, req, body);
  }

  @ApiBearerAuth()
  @Patch('emergencies/:id/status')
  updateEmergencyStatus(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.emergency, 'PATCH', `/emergencies/${id}/status`, req, body);
  }

  // ---------------- HOSPITALS ----------------
  @Public()
  @Get('hospitals')
  listHospitals(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.hospital, 'GET', '/hospitals', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('hospitals/mine')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  myHospitals(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.hospital, 'GET', '/hospitals/mine', req);
  }

  @Public()
  @Get('hospitals/:id')
  getHospital(@Req() req: Request, @Param('id') id: string) {
    return this.proxy.forward(this.proxy.urls.hospital, 'GET', `/hospitals/${id}`, req);
  }

  @ApiBearerAuth()
  @Post('hospitals')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  createHospital(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.hospital, 'POST', '/hospitals', req, body);
  }

  @ApiBearerAuth()
  @Put('hospitals/:id')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateHospital(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.hospital, 'PUT', `/hospitals/${id}`, req, body);
  }

  @ApiBearerAuth()
  @Patch('hospitals/:id/readiness')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateHospitalReadiness(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.hospital, 'PATCH', `/hospitals/${id}/readiness`, req, body);
  }

  @ApiBearerAuth()
  @Patch('hospitals/:id/beds')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateHospitalBeds(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.hospital, 'PATCH', `/hospitals/${id}/beds`, req, body);
  }

  // ---------------- DOCTORS & APPOINTMENTS ----------------
  @Public()
  @Get('doctors')
  listDoctors(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', '/doctors', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('doctors/mine')
  @Roles(Role.DOCTOR, Role.ADMIN)
  myDoctors(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', '/doctors/mine', req);
  }

  @Public()
  @Get('doctors/:id')
  getDoctor(@Req() req: Request, @Param('id') id: string) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', `/doctors/${id}`, req);
  }

  @ApiBearerAuth()
  @Post('doctors')
  @Roles(Role.DOCTOR, Role.HOSPITAL, Role.ADMIN)
  createDoctor(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.doctor, 'POST', '/doctors', req, body);
  }

  @ApiBearerAuth()
  @Patch('doctors/:id/availability')
  @Roles(Role.DOCTOR, Role.HOSPITAL, Role.ADMIN)
  updateDoctorAvailability(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.doctor, 'PATCH', `/doctors/${id}/availability`, req, body);
  }

  @ApiBearerAuth()
  @Post('appointments')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  createAppointment(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.doctor, 'POST', '/appointments', req, body);
  }

  @ApiBearerAuth()
  @Get('appointments/my')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  myAppointments(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', '/appointments/my', req);
  }

  @ApiBearerAuth()
  @Get('appointments/doctor')
  @Roles(Role.DOCTOR)
  doctorAppointments(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', '/appointments/doctor', req);
  }

  @ApiBearerAuth()
  @Get('appointments/hospital/:hospitalId')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  hospitalAppointments(@Req() req: Request, @Param('hospitalId') hospitalId: string) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', `/appointments/hospital/${hospitalId}`, req);
  }

  @ApiBearerAuth()
  @Patch('appointments/:id/status')
  updateAppointmentStatus(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.doctor, 'PATCH', `/appointments/${id}/status`, req, body);
  }

  // ---------------- AMBULANCES ----------------
  @Public()
  @Get('ambulances')
  listAmbulances(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'GET', '/ambulances', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('ambulances/mine')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  myAmbulances(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'GET', '/ambulances/mine', req);
  }

  @ApiBearerAuth()
  @Get('ambulances/trips/mine')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  myTrips(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'GET', '/ambulances/trips/mine', req);
  }

  @Public()
  @Get('ambulances/:id')
  getAmbulance(@Req() req: Request, @Param('id') id: string) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'GET', `/ambulances/${id}`, req);
  }

  @ApiBearerAuth()
  @Post('ambulances')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  createAmbulance(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'POST', '/ambulances', req, body);
  }

  @ApiBearerAuth()
  @Patch('ambulances/:id/availability')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  updateAmbulanceAvailability(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'PATCH', `/ambulances/${id}/availability`, req, body);
  }

  @ApiBearerAuth()
  @Patch('ambulances/:id/location')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  updateAmbulanceLocation(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'PATCH', `/ambulances/${id}/location`, req, body);
  }

  @ApiBearerAuth()
  @Post('ambulances/:id/simulate-step')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  simulateAmbulanceStep(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'POST', `/ambulances/${id}/simulate-step`, req, body);
  }

  @ApiBearerAuth()
  @Post('ambulances/trips/:tripId/respond')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  respondTrip(@Req() req: Request, @Param('tripId') tripId: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'POST', `/ambulances/trips/${tripId}/respond`, req, body);
  }

  @ApiBearerAuth()
  @Patch('ambulances/trips/:tripId/status')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  updateTripStatus(@Req() req: Request, @Param('tripId') tripId: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'PATCH', `/ambulances/trips/${tripId}/status`, req, body);
  }

  // ---------------- BLOOD BANKS ----------------
  @Public()
  @Get('blood-banks')
  listBloodBanks(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'GET', '/blood-banks', req, undefined, query);
  }

  @Public()
  @Get('blood-banks/search')
  searchBloodBanks(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'GET', '/blood-banks/search', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('blood-banks/requests/my')
  myBloodRequests(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'GET', '/blood-banks/requests/my', req);
  }

  @ApiBearerAuth()
  @Post('blood-banks')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  createBloodBank(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'POST', '/blood-banks', req, body);
  }

  @ApiBearerAuth()
  @Put('blood-banks/:id/inventory')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateBloodInventory(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'PUT', `/blood-banks/${id}/inventory`, req, body);
  }

  @ApiBearerAuth()
  @Post('blood-banks/:id/requests')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.HOSPITAL, Role.ADMIN)
  createBloodRequest(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'POST', `/blood-banks/${id}/requests`, req, body);
  }

  @ApiBearerAuth()
  @Patch('blood-banks/requests/:requestId/status')
  updateBloodRequestStatus(@Req() req: Request, @Param('requestId') requestId: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'PATCH', `/blood-banks/requests/${requestId}/status`, req, body);
  }

  // ---------------- NOTIFICATIONS & COMPLAINTS ----------------
  @ApiBearerAuth()
  @Get('notifications')
  listNotifications(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.notification, 'GET', '/notifications', req, undefined, query);
  }

  @ApiBearerAuth()
  @Patch('notifications/:id/read')
  markNotificationRead(@Req() req: Request, @Param('id') id: string) {
    return this.proxy.forward(this.proxy.urls.notification, 'PATCH', `/notifications/${id}/read`, req);
  }

  @ApiBearerAuth()
  @Patch('notifications/read-all')
  markAllNotificationsRead(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.notification, 'PATCH', '/notifications/read-all', req);
  }

  @Public()
  @Post('contact')
  submitContact(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.notification, 'POST', '/contact', req, body);
  }

  @ApiBearerAuth()
  @Post('complaints')
  createComplaint(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.notification, 'POST', '/complaints', req, body);
  }

  @ApiBearerAuth()
  @Get('complaints/my')
  myComplaints(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.notification, 'GET', '/complaints/my', req);
  }

  // ---------------- ADMIN PORTAL ----------------
  @ApiBearerAuth()
  @Get('admin/dashboard')
  @Roles(Role.ADMIN)
  async adminDashboard(@Req() req: Request & { user?: AuthUser }) {
    const [usersRes, hospRes, docRes, ambRes, emgRes, bbRes, compRes] = await Promise.all([
      this.proxy.forward(this.proxy.urls.identity, 'GET', '/users', req, undefined, { limit: 1 }),
      this.proxy.forward(this.proxy.urls.hospital, 'GET', '/hospitals', req, undefined, { limit: 100 }),
      this.proxy.forward(this.proxy.urls.doctor, 'GET', '/doctors', req, undefined, { limit: 100 }),
      this.proxy.forward(this.proxy.urls.ambulance, 'GET', '/ambulances', req, undefined, { limit: 100 }),
      this.proxy.forward(this.proxy.urls.emergency, 'GET', '/emergencies/all', req, undefined, { limit: 100 }),
      this.proxy.forward(this.proxy.urls.bloodBank, 'GET', '/blood-banks', req, undefined, { limit: 100 }),
      this.proxy.forward(this.proxy.urls.notification, 'GET', '/complaints', req),
    ]);

    const hospitals = hospRes?.items || [];
    const doctors = docRes?.items || [];
    const ambulances = ambRes?.items || [];
    const emergencies = emgRes?.items || [];
    const bloodBanks = bbRes?.items || [];
    const complaints = Array.isArray(compRes) ? compRes : [];

    return {
      metrics: {
        totalUsers: usersRes?.pagination?.total || 0,
        totalHospitals: hospRes?.pagination?.total || hospitals.length,
        pendingHospitals: hospitals.filter((h: { verificationStatus: string }) => h.verificationStatus === 'PENDING').length,
        emergencyReadyHospitals: hospitals.filter((h: { emergencyReady: boolean }) => h.emergencyReady).length,
        totalDoctors: docRes?.pagination?.total || doctors.length,
        pendingDoctors: doctors.filter((d: { verificationStatus: string }) => d.verificationStatus === 'PENDING').length,
        totalAmbulances: ambRes?.pagination?.total || ambulances.length,
        availableAmbulances: ambulances.filter((a: { driverAvailable: boolean; vehicleAvailable: boolean }) => a.driverAvailable && a.vehicleAvailable).length,
        pendingAmbulances: ambulances.filter((a: { verificationStatus: string }) => a.verificationStatus === 'PENDING').length,
        totalEmergencies: emgRes?.pagination?.total || emergencies.length,
        activeEmergencies: emergencies.filter((e: { status: string }) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(e.status)).length,
        totalBloodBanks: bbRes?.pagination?.total || bloodBanks.length,
        pendingBloodBanks: bloodBanks.filter((b: { verificationStatus: string }) => b.verificationStatus === 'PENDING').length,
        openComplaints: complaints.filter((c: { status: string }) => c.status === 'OPEN').length,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  @ApiBearerAuth()
  @Get('admin/users')
  @Roles(Role.ADMIN)
  adminUsers(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.identity, 'GET', '/users', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('admin/hospitals')
  @Roles(Role.ADMIN)
  adminHospitals(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.hospital, 'GET', '/hospitals', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('admin/doctors')
  @Roles(Role.ADMIN)
  adminDoctors(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.doctor, 'GET', '/doctors', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('admin/ambulances')
  @Roles(Role.ADMIN)
  adminAmbulances(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'GET', '/ambulances', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('admin/blood-banks')
  @Roles(Role.ADMIN)
  adminBloodBanks(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'GET', '/blood-banks', req, undefined, query);
  }

  @ApiBearerAuth()
  @Patch('admin/users/:id/status')
  @Roles(Role.ADMIN)
  adminUserStatus(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.identity, 'PATCH', `/users/${id}/status`, req, body);
  }

  @ApiBearerAuth()
  @Patch('admin/hospitals/:id/verify')
  @Roles(Role.ADMIN)
  verifyHospital(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.hospital, 'PATCH', `/hospitals/${id}/verify`, req, body);
  }

  @ApiBearerAuth()
  @Patch('admin/doctors/:id/verify')
  @Roles(Role.ADMIN)
  verifyDoctor(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.doctor, 'PATCH', `/doctors/${id}/verify`, req, body);
  }

  @ApiBearerAuth()
  @Patch('admin/ambulances/:id/verify')
  @Roles(Role.ADMIN)
  verifyAmbulance(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.ambulance, 'PATCH', `/ambulances/${id}/verify`, req, body);
  }

  @ApiBearerAuth()
  @Patch('admin/blood-banks/:id/verify')
  @Roles(Role.ADMIN)
  verifyBloodBank(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.bloodBank, 'PATCH', `/blood-banks/${id}/verify`, req, body);
  }

  @ApiBearerAuth()
  @Get('admin/emergencies')
  @Roles(Role.ADMIN)
  adminEmergencies(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.emergency, 'GET', '/emergencies/all', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('admin/audit-logs')
  @Roles(Role.ADMIN)
  adminAuditLogs(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.proxy.forward(this.proxy.urls.notification, 'GET', '/audit-logs', req, undefined, query);
  }

  @ApiBearerAuth()
  @Get('admin/complaints')
  @Roles(Role.ADMIN)
  adminComplaints(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.notification, 'GET', '/complaints', req);
  }

  @ApiBearerAuth()
  @Patch('admin/complaints/:id')
  @Roles(Role.ADMIN)
  adminUpdateComplaint(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.notification, 'PATCH', `/complaints/${id}`, req, body);
  }

  @ApiBearerAuth()
  @Get('admin/config')
  @Roles(Role.ADMIN)
  adminGetConfig(@Req() req: Request) {
    return this.proxy.forward(this.proxy.urls.notification, 'GET', '/admin/config', req);
  }

  @ApiBearerAuth()
  @Put('admin/config')
  @Roles(Role.ADMIN)
  adminUpdateConfig(@Req() req: Request, @Body() body: unknown) {
    return this.proxy.forward(this.proxy.urls.notification, 'PUT', '/admin/config', req, body);
  }
}
