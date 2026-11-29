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
  DomainEventEnvelope,
  InternalAuthGuard,
  InternalOnly,
  Role,
  Roles,
} from '@sahaye/common';
import { NotificationService } from './notification.service';

@Controller()
@UseGuards(InternalAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Post('internal/events')
  @InternalOnly()
  receiveEvent(@Body() event: DomainEventEnvelope) {
    return this.notificationService.handleDomainEvent(event);
  }

  @Get('notifications')
  listNotifications(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.notificationService.listForUser(user, { page, limit, unreadOnly });
  }

  @Patch('notifications/:id/read')
  markRead(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.notificationService.markRead(id, user);
  }

  @Patch('notifications/read-all')
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.notificationService.markAllRead(user);
  }

  @Get('audit-logs')
  @Roles(Role.ADMIN)
  listAuditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
  ) {
    return this.notificationService.listAuditLogs({ page, limit, action });
  }

  @Post('complaints')
  createComplaint(
    @CurrentUser() user: AuthUser,
    @Body() body: { subject: string; category?: string; description: string; targetEntityId?: string },
  ) {
    return this.notificationService.createComplaint(user, body);
  }

  @Post('contact')
  submitPublicContact(
    @Body() body: { name: string; email: string; topic?: string; message: string },
  ) {
    return this.notificationService.createComplaint(
      { sub: '000000000000000000000000', email: body.email, role: Role.PATIENT, name: body.name },
      {
        subject: body.topic || 'Website Partner / Inquiry',
        category: 'CONTACT_INQUIRY',
        description: `From ${body.name} (${body.email}): ${body.message}`,
      },
    );
  }

  @Get('complaints/my')
  listMyComplaints(@CurrentUser() user: AuthUser) {
    return this.notificationService.listMyComplaints(user);
  }

  @Get('complaints')
  @Roles(Role.ADMIN)
  listAllComplaints() {
    return this.notificationService.listAllComplaints();
  }

  @Patch('complaints/:id')
  @Roles(Role.ADMIN)
  updateComplaint(
    @Param('id') id: string,
    @Body() body: { status: string; adminResponse?: string },
  ) {
    return this.notificationService.updateComplaint(id, body);
  }

  @Get('admin/config')
  @Roles(Role.ADMIN)
  getConfig() {
    return this.notificationService.getPlatformConfig();
  }

  @Put('admin/config')
  @Roles(Role.ADMIN)
  updateConfig(
    @CurrentUser() user: AuthUser,
    @Body() body: { key: string; value: Record<string, unknown> },
  ) {
    return this.notificationService.upsertPlatformConfig(body.key, body.value, user.sub);
  }
}
