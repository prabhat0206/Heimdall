import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const configSchema = z.object({
  discordToken: z.string().min(1, "DISCORD_TOKEN is required"),
  discordGuildId: z.string().optional(),
  discordChannelId: z.string().optional(),
  githubToken: z.string().min(1, "GITHUB_TOKEN is required"),
  openaiApiKey: z.string().optional(),
  anthropicApiKey: z.string().optional(),
  googleApiKey: z.string().optional(),
  llmProvider: z.enum(["openai", "anthropic", "google"]).default("openai"),
  llmModel: z.string().default("gpt-4-turbo-preview"),
  llmTemperature: z.number().min(0).max(2).default(0.4),
  targetOrganization: z.string().optional(),
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
  mongoUri: z.string().optional(),
  teamLeadUsername: z.string().min(1, "TEAM_LEAD_USERNAME is required"),
});

export type Config = z.infer<typeof configSchema>;

function loadConfig(): Config {
  try {
    return configSchema.parse({
      discordToken: process.env.DISCORD_TOKEN,
      discordGuildId: process.env.DISCORD_GUILD_ID,
      discordChannelId: process.env.DISCORD_CHANNEL_ID,
      githubToken: process.env.GITHUB_TOKEN,
      openaiApiKey: process.env.OPENAI_API_KEY,
      anthropicApiKey: process.env.ANTHROPIC_API_KEY,
      googleApiKey: process.env.GOOGLE_API_KEY,
      llmProvider: process.env.LLM_PROVIDER,
      llmModel: process.env.LLM_MODEL,
      llmTemperature: process.env.LLM_TEMPERATURE
        ? parseFloat(process.env.LLM_TEMPERATURE)
        : undefined,
      targetOrganization: process.env.TARGET_ORGANIZATION,
      logLevel: process.env.LOG_LEVEL,
      mongoUri: process.env.MONGODB_URI,
      teamLeadUsername: process.env.TEAM_LEAD_USERNAME,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("Configuration error:");
      error.errors.forEach((err) => {
        console.error(`  - ${err.path.join(".")}: ${err.message}`);
      });
      process.exit(1);
    }
    throw error;
  }
}

export const config = loadConfig();
