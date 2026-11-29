import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { HospitalController } from './hospital.controller';
import { HospitalService } from './hospital.service';
import { Hospital, HospitalSchema } from './schemas/hospital.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('HOSPITAL_MONGODB_URI')),
    MongooseModule.forFeature([{ name: Hospital.name, schema: HospitalSchema }]),
    HealthModule,
  ],
  controllers: [HospitalController],
  providers: [
    HospitalService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('hospital-service'),
    },
  ],
  exports: [HospitalService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('hospital-service').use(req, res, next)).forRoutes('*');
  }
}
