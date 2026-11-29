const allowed = ['api-gateway', 'identity-service', 'patient-service', 'hospital-service', 'doctor-service', 'ambulance-service', 'emergency-service', 'blood-bank-service', 'notification-service'];
const service = process.env.SERVICE_NAME;
if (!allowed.includes(service)) throw new Error('Set SERVICE_NAME to an existing SAHAYE service');
require(`../services/${service}/dist/main.js`);
