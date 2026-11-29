import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { PatientController } from './patient.controller';
import { PatientService } from './patient.service';
import { Patient, PatientSchema } from './schemas/patient.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('PATIENT_MONGODB_URI')),
    MongooseModule.forFeature([{ name: Patient.name, schema: PatientSchema }]),
    HealthModule,
  ],
  controllers: [PatientController],
  providers: [
    PatientService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('patient-service'),
    },
  ],
  exports: [PatientService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('patient-service').use(req, res, next)).forRoutes('*');
  }
}
