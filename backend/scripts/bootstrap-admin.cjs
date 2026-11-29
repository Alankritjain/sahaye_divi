require('reflect-metadata');
const { loadEnv } = require('@sahaye/common');
loadEnv();
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../services/identity-service/dist/app.module.js');
const { IdentityService } = require('../services/identity-service/dist/identity.service.js');
const { PASSWORD_PATTERN, normalizePhone } = require('../services/identity-service/dist/dto/account.dto.js');
async function main() {
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim();
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD || '';
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !PASSWORD_PATTERN.test(password)) {
    throw new Error('Set bootstrap configuration in the root .env.');
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  try {
    const result = await app.get(IdentityService).provisionAdmin({ name, email, password, phone: normalizePhone(process.env.ADMIN_BOOTSTRAP_PHONE) || undefined });
    if (result.user.role !== 'ADMIN') throw new Error('Email belongs to a non-admin account.');
    console.log(result.created ? 'Administrator created. No demo healthcare data was added.' : 'Administrator already exists; credentials unchanged.');
  } finally { await app.close(); }
}
main().catch(() => { console.error('Administrator bootstrap failed. Check configuration, account conflicts and database connectivity.'); process.exitCode = 1; });
