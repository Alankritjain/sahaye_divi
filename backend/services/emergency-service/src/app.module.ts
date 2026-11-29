import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { EmergencyController } from './emergency.controller';
import { EmergencyService } from './emergency.service';
import {
  Emergency,
  EmergencyEvent,
  EmergencyEventSchema,
  EmergencySchema,
} from './schemas/emergency.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('EMERGENCY_MONGODB_URI')),
    MongooseModule.forFeature([
      { name: Emergency.name, schema: EmergencySchema },
      { name: EmergencyEvent.name, schema: EmergencyEventSchema },
    ]),
    HealthModule,
  ],
  controllers: [EmergencyController],
  providers: [
    EmergencyService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('emergency-service'),
    },
  ],
  exports: [EmergencyService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('emergency-service').use(req, res, next)).forRoutes('*');
  }
}
