const path = require('node:path');
const fs = require('node:fs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const dbPath = path.resolve(__dirname, '../../.local/mongo');
fs.mkdirSync(dbPath, { recursive: true });
MongoMemoryServer.create({ instance: { port: 27017, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' } }).then(mongo => {
  console.log('Local development MongoDB ready at 127.0.0.1:27017. Data persists in .local/mongo. Press Ctrl+C to stop.');
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await mongo.stop({ doCleanup: false }); process.exit(0); });
}).catch(() => { console.error('Could not start local MongoDB. Check that port 27017 is free and the MongoDB binary can be downloaded.'); process.exit(1); });
