import mongoose from 'mongoose';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export async function connectDB() {
  try {
    if (!config.mongoUri) {
      logger.warn('MONGODB_URI not set, skipping database connection. Context features will be disabled.');
      return;
    }

    await mongoose.connect(config.mongoUri);
    logger.info('Connected to MongoDB');
  } catch (error) {
    logger.error('Failed to connect to MongoDB:', error);
    process.exit(1);
  }
}
