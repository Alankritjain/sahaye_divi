const { startStack } = require('../test/stack.cjs');
startStack(4400).then(async stack => {
  const { IdentityService } = require('../services/identity-service/dist/identity.service.js');
  await stack.identity.get(IdentityService).provisionAdmin({ name: 'Browser Test Admin', email: 'browser-admin@example.test', password: 'BrowserAdmin!234' });
  console.log('Isolated test gateway ready at http://127.0.0.1:4400');
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await stack.close(); process.exit(0); });
}).catch(err => { console.error(err); process.exit(1); });
