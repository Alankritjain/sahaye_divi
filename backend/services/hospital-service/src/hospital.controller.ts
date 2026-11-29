import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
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
  CreateHospitalDto,
  UpdateBedsDto,
  UpdateHospitalDto,
  UpdateReadinessDto,
  VerifyHospitalDto,
} from './dto/hospital.dto';
import { HospitalService } from './hospital.service';

@Controller('hospitals')
@UseGuards(InternalAuthGuard)
export class HospitalController {
  constructor(private readonly hospitalService: HospitalService) {}

  @Public()
  @Get()
  findAll(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('speciality') speciality?: string,
    @Query('emergencyReady') emergencyReady?: string,
    @Query('verifiedOnly') verifiedOnly?: string,
    @Query('verificationStatus') verificationStatus?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.hospitalService.findAll({
      lat,
      lng,
      radiusKm,
      speciality,
      emergencyReady,
      verifiedOnly,
      verificationStatus,
      search,
      page,
      limit,
    });
  }

  @Get('mine')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  findMine(@CurrentUser() user: AuthUser) {
    return this.hospitalService.findMine(user);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.hospitalService.findOne(id);
  }

  @Post()
  @Roles(Role.HOSPITAL, Role.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateHospitalDto) {
    return this.hospitalService.create(user, dto);
  }

  @Put(':id')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateHospitalDto,
  ) {
    return this.hospitalService.update(id, user, dto);
  }

  @Patch(':id/readiness')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateReadiness(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateReadinessDto,
  ) {
    return this.hospitalService.updateReadiness(id, user, dto);
  }

  @Patch(':id/beds')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateBeds(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateBedsDto,
  ) {
    return this.hospitalService.updateBeds(id, user, dto);
  }

  @Patch(':id/verify')
  @Roles(Role.ADMIN)
  verify(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyHospitalDto,
  ) {
    return this.hospitalService.verify(id, user, dto);
  }
}
