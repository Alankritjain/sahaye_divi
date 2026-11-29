import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EventBusService,
  HealthModule,
  RequestContextMiddleware,
  getMongoUri,
} from '@sahaye/common';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';
import {
  PasswordReset,
  PasswordResetSchema,
  RefreshToken,
  RefreshTokenSchema,
  User,
  UserSchema,
} from './schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forRoot(getMongoUri('IDENTITY_MONGODB_URI')),
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: RefreshToken.name, schema: RefreshTokenSchema },
      { name: PasswordReset.name, schema: PasswordResetSchema },
    ]),
    JwtModule.register({}),
    HealthModule,
  ],
  controllers: [IdentityController],
  providers: [
    IdentityService,
    {
      provide: EventBusService,
      useFactory: () => new EventBusService('identity-service'),
    },
  ],
  exports: [IdentityService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('identity-service').use(req, res, next)).forRoutes('*');
  }
}
