import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import {
  AuthUser,
  CurrentUser,
  InternalAuthGuard,
  Role,
  Roles,
} from '@sahaye/common';
import { QrLookupDto, UpdateConsentDto, UpdatePatientProfileDto } from './dto/patient.dto';
import { PatientService } from './patient.service';

@Controller('patients')
@UseGuards(InternalAuthGuard)
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Get('me')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.ADMIN)
  getMe(@CurrentUser() user: AuthUser) {
    return this.patientService.getOrCreateMyProfile(user);
  }

  @Put('me')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdatePatientProfileDto) {
    return this.patientService.updateMyProfile(user, dto);
  }

  @Put('me/consent')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  updateConsent(@CurrentUser() user: AuthUser, @Body() dto: UpdateConsentDto) {
    return this.patientService.updateConsent(user, dto);
  }

  @Post('me/qr/regenerate')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  regenerateQr(@CurrentUser() user: AuthUser) {
    return this.patientService.regenerateQr(user);
  }

  @Get(':id/emergency-info')
  getEmergencyInfo(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.patientService.getEmergencyInfo(id, user);
  }

  @Post('qr/lookup')
  @Roles(Role.HOSPITAL, Role.DOCTOR, Role.AMBULANCE, Role.ADMIN)
  lookupByQr(@Body() dto: QrLookupDto, @CurrentUser() user: AuthUser) {
    return this.patientService.lookupByQr(dto.healthQrToken, user);
  }
}
