import { Message, TextChannel } from 'discord.js';
import { config } from '../config.js';
import { extractPRUrl, parsePRUrl, isTargetOrganization } from '../github/parser.js';
import { reviewPR } from '../ai/graph.js';
import { logger } from '../utils/logger.js';

export async function handleMessage(message: Message) {
  // Ignore bots
  if (message.author.bot) return;

  // Check if bot is mentioned
  if (!message.mentions.has(message.client.user!)) return;

  // Check Guild ID constraint (if configured)
  if (config.discordGuildId && message.guildId !== config.discordGuildId) {
    logger.debug(`Ignoring message from guild ${message.guildId} (expected ${config.discordGuildId})`);
    return;
  }

  // Check Channel ID constraint (if configured)
  if (config.discordChannelId && message.channelId !== config.discordChannelId) {
    logger.debug(`Ignoring message from channel ${message.channelId} (expected ${config.discordChannelId})`);
    return;
  }

  // Extract PR URL
  const prUrl = extractPRUrl(message.content);
  if (!prUrl) {
    await message.reply('Please provide a valid GitHub PR URL.');
    return;
  }

  // Parse and Validate Organization
  const parsed = parsePRUrl(prUrl);
  if (!parsed) {
    await message.reply('Invalid GitHub PR URL format.');
    return;
  }

  if (!isTargetOrganization(parsed.owner, config.targetOrganization)) {
    await message.reply(`I am only allowed to review PRs from the organization: **${config.targetOrganization}**`);
    return;
  }

  logger.info(`Received review request for ${prUrl} from ${message.author.tag}`);

  // Send initial status
  const statusMsg = await message.reply(`👀 **GuardPR is analyzing:** ${parsed.owner}/${parsed.repo}#${parsed.number}\nThis may take a minute...`);

  try {
    // Trigger AI Review
    const result = await reviewPR(prUrl);

    // Format the response
    const emoji = result.approved ? '✅' : '⚠️';

    // Group issues by severity
    const criticals = result.keyFindings.filter(i => i.severity === 'critical');
    const warnings = result.keyFindings.filter(i => i.severity === 'warning');
    const suggestions = result.keyFindings.filter(i => i.severity === 'suggestion');

    let findingsText = '';

    const formatIssue = (i: any, idx: number) => {
      const fileInfo = i.file && i.file !== 'N/A' ? ` \`[${i.file}${i.line ? `:${i.line}` : ''}]\`` : '';
      return `**${idx}.** ${i.message.trim()}${fileInfo}`;
    };

    if (criticals.length > 0) {
      findingsText += `\n### 🔴 Critical Issues\n${criticals.map((i, idx) => formatIssue(i, idx + 1)).join('\n')}`;
    }
    if (warnings.length > 0) {
      findingsText += `\n### 🟠 Warnings\n${warnings.map((i, idx) => formatIssue(i, idx + 1)).join('\n')}`;
    }
    if (suggestions.length > 0) {
      findingsText += `\n### 🔵 Suggestions\n${suggestions.map((i, idx) => formatIssue(i, idx + 1)).join('\n')}`;
    }

    if (!findingsText) findingsText = '✅ No major issues found.';

    const summary = `### 📝 Summary
${result.summary.trim()}

${findingsText}`;

    // Split message if too long (Discord limit is 2000 chars)
    const DISCORD_LIMIT = 2000;
    if (summary.length > DISCORD_LIMIT) {
        const chunks: string[] = [];
        let currentChunk = '';

        const lines = summary.split('\n');
        for (const line of lines) {
            if ((currentChunk + line + '\n').length > DISCORD_LIMIT) {
                if (currentChunk) {
                    chunks.push(currentChunk);
                    currentChunk = '';
                }
                // If a single line is too long, force split it
                if (line.length > DISCORD_LIMIT) {
                    const parts = line.match(new RegExp(`[\\s\\S]{1,${DISCORD_LIMIT}}`, 'g')) || [];
                    chunks.push(...parts);
                } else {
                    currentChunk += line + '\n';
                }
            } else {
                currentChunk += line + '\n';
            }
        }
        if (currentChunk) chunks.push(currentChunk);

        for (let i = 0; i < chunks.length; i++) {
            if (i === 0) {
                await statusMsg.edit(chunks[i]);
            } else {
                if (message.channel instanceof TextChannel) {
                    await message.channel.send(chunks[i]);
                } else {
                    await message.reply(chunks[i]);
                }
            }
        }
    } else {
        await statusMsg.edit(summary);
    }

  } catch (error) {
    logger.error('Error processing PR review', error);
    await statusMsg.edit(`❌ **Error:** Failed to review PR. ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
