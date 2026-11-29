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
  InternalOnly,
  Public,
  Role,
  Roles,
} from '@sahaye/common';
import {
  CreateAmbulanceDto,
  RequestTripDto,
  RespondTripDto,
  SimulateStepDto,
  UpdateAvailabilityDto,
  UpdateLocationDto,
  UpdateTripStatusDto,
  VerifyAmbulanceDto,
} from './dto/ambulance.dto';
import { AmbulanceService } from './ambulance.service';

@Controller('ambulances')
@UseGuards(InternalAuthGuard)
export class AmbulanceController {
  constructor(private readonly ambulanceService: AmbulanceService) {}

  @Public()
  @Get()
  findAll(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('availableOnly') availableOnly?: string,
    @Query('vehicleType') vehicleType?: string,
    @Query('verifiedOnly') verifiedOnly?: string,
    @Query('verificationStatus') verificationStatus?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ambulanceService.findAll({
      lat,
      lng,
      availableOnly,
      vehicleType,
      verifiedOnly,
      verificationStatus,
      page,
      limit,
    });
  }

  @Get('mine')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  findMine(@CurrentUser() user: AuthUser) {
    return this.ambulanceService.findMine(user);
  }

  @Get('trips/mine')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  listMyTrips(@CurrentUser() user: AuthUser) {
    return this.ambulanceService.listMyTrips(user);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ambulanceService.findOne(id);
  }

  @Post()
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAmbulanceDto) {
    return this.ambulanceService.create(user, dto);
  }

  @Patch(':id/availability')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  updateAvailability(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.ambulanceService.updateAvailability(id, user, dto);
  }

  @Patch(':id/location')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  updateLocation(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateLocationDto,
  ) {
    return this.ambulanceService.updateLocation(id, user, dto);
  }

  @Post(':id/simulate-step')
  @Roles(Role.AMBULANCE, Role.ADMIN)
  simulateStep(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SimulateStepDto,
  ) {
    return this.ambulanceService.simulateStep(id, user, dto);
  }

  @Patch(':id/verify')
  @Roles(Role.ADMIN)
  verify(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyAmbulanceDto,
  ) {
    return this.ambulanceService.verify(id, user, dto);
  }

  @Post('trips/request')
  @InternalOnly()
  requestTrip(@Body() dto: RequestTripDto) {
    return this.ambulanceService.requestTrip(dto);
  }

  @Post('trips/:tripId/respond')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  respondTrip(
    @Param('tripId') tripId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: RespondTripDto,
  ) {
    return this.ambulanceService.respondTrip(tripId, user, dto);
  }

  @Patch('trips/:tripId/status')
  @Roles(Role.AMBULANCE, Role.HOSPITAL, Role.ADMIN)
  updateTripStatus(
    @Param('tripId') tripId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateTripStatusDto,
  ) {
    return this.ambulanceService.updateTripStatus(tripId, user, dto.status);
  }
}
