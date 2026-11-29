import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { AmbulanceController } from './ambulance.controller';
import { AmbulanceService } from './ambulance.service';
import {
  Ambulance,
  AmbulanceSchema,
  AmbulanceTrip,
  AmbulanceTripSchema,
} from './schemas/ambulance.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('AMBULANCE_MONGODB_URI')),
    MongooseModule.forFeature([
      { name: Ambulance.name, schema: AmbulanceSchema },
      { name: AmbulanceTrip.name, schema: AmbulanceTripSchema },
    ]),
    HealthModule,
  ],
  controllers: [AmbulanceController],
  providers: [
    AmbulanceService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('ambulance-service'),
    },
  ],
  exports: [AmbulanceService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('ambulance-service').use(req, res, next)).forRoutes('*');
  }
}
