import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthUser, PUBLIC_KEY, createInternalClient, getServiceUrls } from '@sahaye/common';
import axios from 'axios';

@Injectable()
export class GatewayJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const authHeader = String(req.headers.authorization || '');
    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization Bearer token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Empty Bearer token');
    }

    try {
      const secret = process.env.JWT_ACCESS_SECRET || 'change-me-access-secret-min-32-chars-dev-only';
      const payload = await this.jwtService.verifyAsync<AuthUser>(token, { secret });
      const { data } = await createInternalClient(getServiceUrls().identity).post<AuthUser>('/internal/auth/session', { accessToken: token });
      req.user = data;
      return true;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status !== 401) {
        throw new ServiceUnavailableException('Account service is unavailable. Please retry.');
      }
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
