import { Client, GatewayIntentBits, Events } from 'discord.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import { handleMessage } from './handlers.js';

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, (c) => {
  logger.info(`Ready! Logged in as ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  try {
    await handleMessage(message);
  } catch (error) {
    logger.error('Error handling message:', error);
  }
});

export async function startBot() {
  try {
    await client.login(config.discordToken);
  } catch (error) {
    logger.error('Failed to login to Discord:', error);
    process.exit(1);
  }
}
