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
  CreateBloodBankDto,
  CreateBloodRequestDto,
  UpdateBloodRequestStatusDto,
  UpdateInventoryDto,
  VerifyBloodBankDto,
} from './dto/blood-bank.dto';
import { BloodBankService } from './blood-bank.service';

@Controller('blood-banks')
@UseGuards(InternalAuthGuard)
export class BloodBankController {
  constructor(private readonly bloodBankService: BloodBankService) {}

  @Public()
  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('verifiedOnly') verifiedOnly?: string,
    @Query('verificationStatus') verificationStatus?: string,
  ) {
    return this.bloodBankService.findAll({ page, limit, verifiedOnly, verificationStatus });
  }

  @Public()
  @Get('search')
  search(
    @Query('bloodGroup') bloodGroup?: string,
    @Query('componentType') componentType?: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('verifiedOnly') verifiedOnly?: string,
  ) {
    return this.bloodBankService.search({
      bloodGroup,
      componentType,
      lat,
      lng,
      radiusKm,
      verifiedOnly,
    });
  }

  @Get('requests/my')
  listMyRequests(@CurrentUser() user: AuthUser) {
    return this.bloodBankService.listMyRequests(user);
  }

  @Post()
  @Roles(Role.HOSPITAL, Role.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBloodBankDto) {
    return this.bloodBankService.create(user, dto);
  }

  @Put(':id/inventory')
  @Roles(Role.HOSPITAL, Role.ADMIN)
  updateInventory(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateInventoryDto,
  ) {
    return this.bloodBankService.updateInventory(id, user, dto);
  }

  @Patch(':id/verify')
  @Roles(Role.ADMIN)
  verify(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyBloodBankDto,
  ) {
    return this.bloodBankService.verify(id, user, dto);
  }

  @Post(':id/requests')
  @Roles(Role.PATIENT, Role.GUARDIAN, Role.HOSPITAL, Role.ADMIN)
  createRequest(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBloodRequestDto,
  ) {
    return this.bloodBankService.createRequest(id, user, dto);
  }

  @Patch('requests/:requestId/status')
  updateRequestStatus(
    @Param('requestId') requestId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateBloodRequestStatusDto,
  ) {
    return this.bloodBankService.updateRequestStatus(requestId, user, dto.status);
  }
}
