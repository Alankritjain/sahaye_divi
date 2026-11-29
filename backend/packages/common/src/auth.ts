import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as crypto from 'crypto';
import { Role } from './constants';

export interface AuthUser {
  sub: string;
  email: string;
  role: Role;
  name: string;
  jti?: string;
  status?: string;
}

export const ROLES_KEY = 'sahaye_roles';
export const PUBLIC_KEY = 'sahaye_public';
export const INTERNAL_ONLY_KEY = 'sahaye_internal_only';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(PUBLIC_KEY, true);
export const InternalOnly = () => SetMetadata(INTERNAL_ONLY_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);

export function getInternalSecret(): string {
  return process.env.INTERNAL_SERVICE_SECRET || 'change-me-internal-hmac-secret-dev-only';
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Protects internal microservice endpoints.
 * Requires valid x-internal-service-secret header from API Gateway or peer service.
 * Also hydrates request.user from trusted gateway-forwarded headers when present.
 */
@Injectable()
export class InternalAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const incomingSecret = String(req.headers['x-internal-service-secret'] || '');
    const expectedSecret = getInternalSecret();

    if (!incomingSecret || !safeEqual(incomingSecret, expectedSecret)) {
      throw new UnauthorizedException('Direct access without internal service authorization is denied');
    }

    const internalOnly = this.reflector.getAllAndOverride<boolean>(INTERNAL_ONLY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const userId = req.headers['x-user-id'];
    const userRole = req.headers['x-user-role'];
    const userEmail = req.headers['x-user-email'];
    const userName = req.headers['x-user-name'];

    if (userId && userRole) {
      req.user = {
        sub: String(userId),
        role: String(userRole) as Role,
        email: String(userEmail || ''),
        name: String(userName || ''),
        status: String(req.headers['x-user-status'] || ''),
      };
    }

    if (internalOnly) {
      return true;
    }

    if (!req.user) throw new UnauthorizedException('User identity required');

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredRoles && requiredRoles.length > 0) {
      if (!req.user) {
        throw new UnauthorizedException('User identity required');
      }
      if (!requiredRoles.includes(req.user.role)) {
        throw new ForbiddenException(`Role ${req.user.role} is not permitted for this action`);
      }
    }

    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const req = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = req.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(`Requires one of roles: ${requiredRoles.join(', ')}`);
    }
    return true;
  }
}
