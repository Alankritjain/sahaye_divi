import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { DoctorController } from './doctor.controller';
import { DoctorService } from './doctor.service';
import { Appointment, AppointmentSchema, Doctor, DoctorSchema } from './schemas/doctor.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('DOCTOR_MONGODB_URI')),
    MongooseModule.forFeature([
      { name: Doctor.name, schema: DoctorSchema },
      { name: Appointment.name, schema: AppointmentSchema },
    ]),
    HealthModule,
  ],
  controllers: [DoctorController],
  providers: [
    DoctorService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('doctor-service'),
    },
  ],
  exports: [DoctorService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('doctor-service').use(req, res, next)).forRoutes('*');
  }
}
