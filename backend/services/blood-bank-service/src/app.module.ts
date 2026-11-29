import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { BloodBankController } from './blood-bank.controller';
import { BloodBankService } from './blood-bank.service';
import {
  BloodBank,
  BloodBankSchema,
  BloodInventory,
  BloodInventorySchema,
  BloodRequest,
  BloodRequestSchema,
} from './schemas/blood-bank.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('BLOOD_BANK_MONGODB_URI')),
    MongooseModule.forFeature([
      { name: BloodBank.name, schema: BloodBankSchema },
      { name: BloodInventory.name, schema: BloodInventorySchema },
      { name: BloodRequest.name, schema: BloodRequestSchema },
    ]),
    HealthModule,
  ],
  controllers: [BloodBankController],
  providers: [
    BloodBankService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('blood-bank-service'),
    },
  ],
  exports: [BloodBankService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('blood-bank-service').use(req, res, next)).forRoutes('*');
  }
}
