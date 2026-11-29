const { randomBytes } = require('node:crypto');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { getModelToken } = require('@nestjs/mongoose');

// Always creates an isolated real mongod process. Never reads or resets an Atlas database.
async function startStack(gatewayPort = 0) {
  const mongo = await MongoMemoryServer.create();
  Object.assign(process.env, {
    NODE_ENV: 'test', MONGODB_URI: mongo.getUri('sahaye_test'), EVENT_BUS_MODE: 'http-bridge',
    JWT_ACCESS_SECRET: randomBytes(40).toString('hex'), JWT_REFRESH_SECRET: randomBytes(40).toString('hex'),
    INTERNAL_SERVICE_SECRET: randomBytes(40).toString('hex'), RATE_LIMIT_PER_MIN: '10000', AUTH_RATE_LIMIT_PER_MIN: '10000',
    JWT_ACCESS_EXPIRES_IN: '15m', JWT_REFRESH_EXPIRES_IN: '7d',
    SMTP_HOST: '', TWILIO_ACCOUNT_SID: '', WHATSAPP_API_TOKEN: '',
  });
  for (const key of ['IDENTITY', 'PATIENT', 'NOTIFICATION', 'HOSPITAL', 'DOCTOR', 'AMBULANCE', 'EMERGENCY', 'BLOOD_BANK']) process.env[`${key}_MONGODB_URI`] = process.env.MONGODB_URI;
  const { AllExceptionsFilter } = require('@sahaye/common');
  const apps = [];
  try {
    async function boot(service, envKey, prefix, port = 0) {
      const { AppModule } = require(`../services/${service}/dist/app.module.js`);
      const app = await NestFactory.create(AppModule, { logger: false });
      apps.push(app);
      if (prefix) app.setGlobalPrefix(prefix);
      app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
      app.useGlobalFilters(new AllExceptionsFilter(service));
      await app.listen(port, '127.0.0.1');
      process.env[envKey] = await app.getUrl();
      console.log(`Test ${service} ready`);
      return app;
    }
    const identity = await boot('identity-service', 'IDENTITY_SERVICE_URL');
    const patient = await boot('patient-service', 'PATIENT_SERVICE_URL');
    const notification = await boot('notification-service', 'NOTIFICATION_SERVICE_URL');
    const services = {};
    for (const [service, key] of [['hospital', 'HOSPITAL'], ['doctor', 'DOCTOR'], ['ambulance', 'AMBULANCE'], ['emergency', 'EMERGENCY'], ['blood-bank', 'BLOOD_BANK']]) {
      services[service] = await boot(`${service}-service`, `${key}_SERVICE_URL`);
    }
    const gateway = await boot('api-gateway', 'GATEWAY_URL', 'api', gatewayPort);
    const users = identity.get(getModelToken('User'));
    const sessions = identity.get(getModelToken('RefreshToken'));
    const patients = patient.get(getModelToken('Patient'));
    await Promise.all([users.init(), sessions.init(), patients.init()]);
    return { origin: process.env.GATEWAY_URL, identity, patient, notification, gateway, services, users, sessions, patients,
      close: async () => { for (const app of apps.reverse()) await app.close(); await mongo.stop(); } };
  } catch (err) {
    for (const app of apps.reverse()) await app.close();
    await mongo.stop();
    throw err;
  }
}
module.exports = { startStack };
