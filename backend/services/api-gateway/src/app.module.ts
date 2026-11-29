import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { RequestContextMiddleware, RolesGuard } from '@sahaye/common';
import { GatewayController } from './gateway.controller';
import { GatewayJwtGuard } from './guards/jwt.guard';
import { ProxyService } from './proxy.service';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [
    JwtModule.register({}),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: Number(process.env.RATE_LIMIT_PER_MIN || 120),
      },
    ]),
  ],
  controllers: [GatewayController],
  providers: [
    ProxyService,
    RealtimeGateway,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: GatewayJwtGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply((req, res, next) => new RequestContextMiddleware('api-gateway').use(req, res, next)).forRoutes('*');
  }
}
