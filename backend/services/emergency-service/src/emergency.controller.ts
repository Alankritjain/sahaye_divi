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
  Role,
  Roles,
} from '@sahaye/common';
import {
  AmbulanceResponseDto,
  AssignAmbulanceDto,
  CreateEmergencyDto,
  HospitalResponseDto,
  SelectHospitalDto,
  UpdateEmergencyStatusDto,
} from './dto/emergency.dto';
import { EmergencyService } from './emergency.service';

@Controller('emergencies')
@UseGuards(InternalAuthGuard)
export class EmergencyController {
  constructor(private readonly emergencyService: EmergencyService) {}

  @Post()
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.ADMIN)
  createSos(@CurrentUser() user: AuthUser, @Body() dto: CreateEmergencyDto) {
    return this.emergencyService.createSos(user, dto);
  }

  @Get('my')
  @Roles(Role.PATIENT, Role.GUARDIAN)
  listMy(@CurrentUser() user: AuthUser) {
    return this.emergencyService.listMy(user);
  }

  @Get('hospital')
  @Roles(Role.HOSPITAL, Role.DOCTOR, Role.ADMIN)
  listForHospital(@CurrentUser() user: AuthUser) {
    return this.emergencyService.listForHospital(user);
  }

  @Get('ambulance')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  listForAmbulance(@CurrentUser() user: AuthUser) {
    return this.emergencyService.listForAmbulance(user);
  }

  @Get('all')
  @Roles(Role.ADMIN)
  listAll(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.emergencyService.listAll({ status, page, limit });
  }

  @Get(':id')
  getById(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.emergencyService.getById(id, user);
  }

  @Post(':id/select-hospital')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.ADMIN)
  selectHospital(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SelectHospitalDto,
  ) {
    return this.emergencyService.selectHospital(id, user, dto);
  }

  @Post(':id/hospital-response')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  hospitalResponse(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: HospitalResponseDto,
  ) {
    return this.emergencyService.hospitalRespond(id, user, dto);
  }

  @Post(':id/assign-ambulance')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.HOSPITAL, Role.ADMIN)
  assignAmbulance(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: AssignAmbulanceDto,
  ) {
    return this.emergencyService.assignAmbulance(id, user, dto);
  }

  @Post(':id/ambulance-response')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  ambulanceResponse(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: AmbulanceResponseDto,
  ) {
    return this.emergencyService.ambulanceRespond(id, user, dto);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateEmergencyStatusDto,
  ) {
    return this.emergencyService.updateStatus(id, user, dto);
  }
}
