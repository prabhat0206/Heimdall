import { startBot } from './bot/index.js';
import { logger } from './utils/logger.js';
import { connectDB } from './db/index.js';

async function main() {
  logger.info('Starting Heimdall...');
  await connectDB();
  await startBot();
}

main().catch((error) => {
  logger.error('Unhandled error in main process:', error);
  process.exit(1);
});
