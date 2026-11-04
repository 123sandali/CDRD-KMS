import app from './app.js';
import { env } from './config/env.js';
import {
  connectDatabase,
  prisma,
} from './config/database.js';

async function startServer() {
  try {
    // Connect to MySQL first
    await connectDatabase();

    // Start Express after successful connection
    const server = app.listen(env.PORT, () => {
      console.log('-----------------------------------');
      console.log('CDRD KMS Backend Started');
      console.log(`Server: http://localhost:${env.PORT}`);
      console.log(`Health: http://localhost:${env.PORT}/api/health`);
      console.log('-----------------------------------');
    });

    async function shutdown() {
      console.log('Shutting down CDRD KMS...');

      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    }

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

  } catch (error) {
    console.error('Unable to start backend.');
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();