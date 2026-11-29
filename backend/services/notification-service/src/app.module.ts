import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import {
  AuditLog,
  AuditLogSchema,
  Complaint,
  ComplaintSchema,
  Notification,
  NotificationSchema,
  PlatformConfig,
  PlatformConfigSchema,
  ProcessedEvent,
  ProcessedEventSchema,
} from './schemas/notification.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('NOTIFICATION_MONGODB_URI')),
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: Complaint.name, schema: ComplaintSchema },
      { name: PlatformConfig.name, schema: PlatformConfigSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    HealthModule,
  ],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('notification-service'),
    },
  ],
  exports: [NotificationService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('notification-service').use(req, res, next)).forRoutes('*');
  }
}
