import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AccountStatus,
  AuthUser,
  CurrentUser,
  InternalAuthGuard,
  InternalOnly,
  Role,
  Roles,
} from '@sahaye/common';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateUserStatusDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { IdentityService } from './identity.service';
import { ChangePasswordDto, SessionDto, UpdateAccountDto } from './dto/account.dto';

@Controller()
@UseGuards(InternalAuthGuard)
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Post('auth/register')
  @InternalOnly()
  register(@Body() dto: RegisterDto) {
    return this.identityService.register(dto);
  }

  @Post('auth/login')
  @InternalOnly()
  login(@Body() dto: LoginDto) {
    return this.identityService.login(dto);
  }

  @Post('auth/refresh')
  @InternalOnly()
  refresh(@Body() dto: RefreshTokenDto) {
    return this.identityService.refresh(dto);
  }

  @Post('auth/logout')
  @InternalOnly()
  logout(@Body() body: { refreshToken?: string }) {
    return this.identityService.logout(body?.refreshToken);
  }

  @Get('auth/me')
  getMe(@CurrentUser() user: AuthUser) {
    return this.identityService.getMe(user.sub);
  }

  @Post('internal/auth/session')
  @InternalOnly()
  session(@Body() dto: SessionDto) {
    return this.identityService.validateSession(dto.accessToken);
  }

  @Patch('auth/me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateAccountDto) {
    return this.identityService.updateAccount(user.sub, dto);
  }

  @Post('auth/change-password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.identityService.changePassword(user.sub, dto);
  }

  @Post('auth/verify-email')
  @InternalOnly()
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.identityService.verifyEmail(dto);
  }

  @Post('auth/forgot-password')
  @InternalOnly()
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.identityService.forgotPassword(dto);
  }

  @Post('auth/reset-password')
  @InternalOnly()
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.identityService.resetPassword(dto);
  }

  @Post('internal/provision-admin')
  @InternalOnly()
  provisionAdmin(@Body() body: { name: string; email: string; password: string; phone?: string }) {
    return this.identityService.provisionAdmin(body);
  }

  @Get('users')
  @Roles(Role.ADMIN)
  listUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.identityService.listUsers({ page, limit, role, status, search });
  }

  @Patch('users/:id/status')
  @Roles(Role.ADMIN)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.identityService.updateUserStatus(id, dto.status as AccountStatus, user.sub);
  }
}
