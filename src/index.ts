import { startBot } from './bot/index.js';
import { logger } from './utils/logger.js';

async function main() {
  logger.info('Starting GuardPR...');
  await startBot();
}

main().catch((error) => {
  logger.error('Unhandled error in main process:', error);
  process.exit(1);
});
