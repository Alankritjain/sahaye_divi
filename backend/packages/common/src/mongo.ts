import * as dotenv from 'dotenv';
import * as path from 'path';

let envLoaded = false;

export function loadEnv(): void {
  if (envLoaded) return;
  envLoaded = true;
  // Load workspace root .env if present, then local service .env
  dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
  dotenv.config({ path: path.resolve(process.cwd(), '../../../.env') });
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
  dotenv.config();
  if (process.env.NODE_ENV === 'production') {
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'INTERNAL_SERVICE_SECRET']) {
      const secret = process.env[key];
      if (!secret || secret.length < 32 || secret.startsWith('change-me')) {
        throw new Error(`${key} must be a unique secret of at least 32 characters in production`);
      }
    }
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in production');
  }
}

export function getMongoUri(serviceOverrideEnv?: string): string {
  loadEnv();
  if (serviceOverrideEnv && process.env[serviceOverrideEnv]) {
    return process.env[serviceOverrideEnv] as string;
  }
  return process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sahaye';
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export function parsePagination(page?: unknown, limit?: unknown): {
  page: number;
  limit: number;
  skip: number;
} {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  return { page: p, limit: l, skip: (p - 1) * l };
}
