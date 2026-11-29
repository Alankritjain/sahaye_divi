import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthUser,
  CurrentUser,
  InternalAuthGuard,
  Public,
  Role,
  Roles,
} from '@sahaye/common';
import {
  CreateAppointmentDto,
  CreateDoctorDto,
  UpdateAppointmentStatusDto,
  UpdateDoctorAvailabilityDto,
  VerifyDoctorDto,
} from './dto/doctor.dto';
import { DoctorService } from './doctor.service';

@Controller()
@UseGuards(InternalAuthGuard)
export class DoctorController {
  constructor(private readonly doctorService: DoctorService) {}

  @Public()
  @Get('doctors')
  findAll(
    @Query('speciality') speciality?: string,
    @Query('hospitalId') hospitalId?: string,
    @Query('availableForEmergency') availableForEmergency?: string,
    @Query('availableForOpd') availableForOpd?: string,
    @Query('verifiedOnly') verifiedOnly?: string,
    @Query('verificationStatus') verificationStatus?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.doctorService.findAll({
      speciality,
      hospitalId,
      availableForEmergency,
      availableForOpd,
      verifiedOnly,
      verificationStatus,
      search,
      page,
      limit,
    });
  }

  @Get('doctors/mine')
  @Roles(Role.DOCTOR, Role.ADMIN)
  findMine(@CurrentUser() user: AuthUser) {
    return this.doctorService.findMine(user);
  }

  @Public()
  @Get('doctors/:id')
  findOne(@Param('id') id: string) {
    return this.doctorService.findOne(id);
  }

  @Post('doctors')
  @Roles(Role.DOCTOR, Role.HOSPITAL, Role.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDoctorDto) {
    return this.doctorService.create(user, dto);
  }

  @Patch('doctors/:id/availability')
  @Roles(Role.DOCTOR, Role.HOSPITAL, Role.ADMIN)
  updateAvailability(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateDoctorAvailabilityDto,
  ) {
    return this.doctorService.updateAvailability(id, user, dto);
  }

  @Patch('doctors/:id/verify')
  @Roles(Role.ADMIN)
  verify(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyDoctorDto,
  ) {
    return this.doctorService.verify(id, user, dto);
  }

  @Post('appointments')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  createAppointment(@CurrentUser() user: AuthUser, @Body() dto: CreateAppointmentDto) {
    return this.doctorService.createAppointment(user, dto);
  }

  @Get('appointments/my')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  listMyAppointments(@CurrentUser() user: AuthUser) {
    return this.doctorService.listMyAppointments(user);
  }

  @Get('appointments/doctor')
  @Roles(Role.DOCTOR)
  listDoctorAppointments(@CurrentUser() user: AuthUser) {
    return this.doctorService.listDoctorAppointments(user);
  }

  @Get('appointments/hospital/:hospitalId')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  listHospitalAppointments(@Param('hospitalId') hospitalId: string, @CurrentUser() user: AuthUser) {
    return this.doctorService.listHospitalAppointments(hospitalId, user);
  }

  @Patch('appointments/:id/status')
  updateAppointmentStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateAppointmentStatusDto,
  ) {
    return this.doctorService.updateAppointmentStatus(id, user, dto.status);
  }
}
