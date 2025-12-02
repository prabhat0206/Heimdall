import { Message, TextChannel } from "discord.js";
import { config } from "../config.js";
import {
  extractPRUrl,
  parsePRUrl,
  isTargetOrganization,
} from "../github/parser.js";
import { reviewPR } from "../ai/graph.js";
import { logger } from "../utils/logger.js";
import { PRContext } from "../db/models/Context.js";
import { handleChat } from "../ai/chat.js";
import { splitMessage } from "../utils/discord.js";

export async function handleMessage(message: Message) {
  // Ignore bots
  if (message.author.bot) return;

  // Check if bot is mentioned
  if (!message.mentions.has(message.client.user!)) return;

  // Check Guild ID constraint (if configured)
  if (config.discordGuildId && message.guildId !== config.discordGuildId) {
    logger.debug(
      `Ignoring message from guild ${message.guildId} (expected ${config.discordGuildId})`
    );
    return;
  }

  // Check Channel ID constraint (if configured)
  if (
    config.discordChannelId &&
    message.channelId !== config.discordChannelId
  ) {
    logger.debug(
      `Ignoring message from channel ${message.channelId} (expected ${config.discordChannelId})`
    );
    return;
  }

  // Check if this is a reply to a previous review
  // Check if this is a reply to a previous review
  let context;

  if (message.reference?.messageId) {
    context = await PRContext.findOne({
      $or: [
        { threadId: message.reference.messageId },
        { messageIds: message.reference.messageId },
      ],
    });
  } else {
    // Fallback: Check for the most recent active context in this channel
    // We look for a context updated in the last 24 hours to avoid resurrecting very old threads
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    context = await PRContext.findOne({
      channelId: message.channelId,
      lastUpdated: { $gte: oneDayAgo },
    }).sort({ lastUpdated: -1 });

    if (context) {
      logger.debug(
        `Found context via fallback: ${context.prUrl} (Last updated: ${context.lastUpdated})`
      );
    } else {
      logger.debug(
        `No context found via fallback for channel ${message.channelId}`
      );
    }
  }

  if (context) {
    // If we found a context but it wasn't a direct reply, we should verify it's not a new command
    // Commands usually start with the bot mention which is handled at the top, but let's be safe
    // If the message contains a URL, it might be a new review request, so we should check that first
    const potentialUrl = extractPRUrl(message.content);
    if (!potentialUrl) {
      await handleChatInteraction(message, context);
      return;
    }
    // If there is a URL, we fall through to the new review logic
  }

  // Extract PR URL
  const prUrl = extractPRUrl(message.content);
  if (!prUrl) {
    // If it's a reply but no context found, and no URL, maybe user is just chatting?
    // For now, only respond if it looks like a PR request or valid reply context.
    if (message.reference?.messageId) {
      await message.reply(
        "I lost the context for this thread. Please start a new review."
      );
      return;
    }

    await message.reply("Please provide a valid GitHub PR URL.");
    return;
  }

  // Parse and Validate Organization
  const parsed = parsePRUrl(prUrl);
  if (!parsed) {
    await message.reply("Invalid GitHub PR URL format.");
    return;
  }

  if (!isTargetOrganization(parsed.owner, config.targetOrganization)) {
    await message.reply(
      `I am only allowed to review PRs from the organization: **${config.targetOrganization}**`
    );
    return;
  }

  logger.info(
    `Received review request for ${prUrl} from ${message.author.tag}`
  );

  // Send initial status
  const statusMsg = await message.reply(
    `👀 **GuardPR is analyzing:** ${parsed.owner}/${parsed.repo}#${parsed.number}\nThis may take a minute...`
  );

  try {
    // Trigger AI Review
    const result = await reviewPR(prUrl);

    // Format the response
    // Format the response
    const verdictEmojis = {
      approved: "✅",
      rejected: "❌",
      changes_needed: "✏️",
      concern: "🤔",
    };
    const emoji = verdictEmojis[result.verdict] || "❓";

    let verdictText = `**Verdict:** ${emoji} ${result.verdict.replace("_", " ").toUpperCase()}`;

    // Tagging logic for approval
    if (result.verdict === "approved" && message.guild) {
      try {
        // Try to find the user by username "encoded_programmer"
        // We use fetch to ensure we get the user even if not cached
        const members = await message.guild.members.fetch({
          query: "encoded_programmer",
          limit: 1,
        });
        const targetUser = members.first();

        if (targetUser) {
          verdictText += `\n\ncc: ${targetUser.toString()}`;
        } else {
          // Fallback to text mention if user not found
          verdictText += `\n\ncc: @encoded_programmer`;
        }
      } catch (e) {
        logger.error("Failed to tag user", e);
        verdictText += `\n\ncc: @encoded_programmer`;
      }
    } else if (result.verdict === "approved") {
      verdictText += `\n\ncc: @encoded_programmer`;
    }

    // Group issues by severity
    const criticals = result.keyFindings.filter(
      (i) => i.severity === "critical"
    );
    const warnings = result.keyFindings.filter((i) => i.severity === "warning");
    const suggestions = result.keyFindings.filter(
      (i) => i.severity === "suggestion"
    );

    let findingsText = "";

    const formatIssue = (i: any, idx: number) => {
      const fileInfo =
        i.file && i.file !== "N/A"
          ? ` \`[${i.file}${i.line ? `:${i.line}` : ""}]\``
          : "";
      return `**${idx}.** ${i.message.trim()}${fileInfo}`;
    };

    if (criticals.length > 0) {
      findingsText += `\n### 🔴 Critical Issues\n${criticals.map((i, idx) => formatIssue(i, idx + 1)).join("\n")}`;
    }
    if (warnings.length > 0) {
      findingsText += `\n### 🟠 Warnings\n${warnings.map((i, idx) => formatIssue(i, idx + 1)).join("\n")}`;
    }
    if (suggestions.length > 0) {
      findingsText += `\n### 🔵 Suggestions\n${suggestions.map((i, idx) => formatIssue(i, idx + 1)).join("\n")}`;
    }

    if (!findingsText) findingsText = "✅ No major issues found.";

    const summary = `### 📝 Summary
${verdictText}

${result.summary.trim()}

${findingsText}`;

    // Split message if too long (Discord limit is 2000 chars)
    // Split message if too long (Discord limit is 2000 chars)
    const DISCORD_LIMIT = 2000;
    const sentMessageIds: string[] = [statusMsg.id];

    if (summary.length > DISCORD_LIMIT) {
      const chunks = splitMessage(summary, DISCORD_LIMIT);
      for (let i = 0; i < chunks.length; i++) {
        if (i === 0) {
          await statusMsg.edit(chunks[i]);
        } else {
          let sentMsg;
          if (message.channel instanceof TextChannel) {
            sentMsg = await message.channel.send(chunks[i]);
          } else {
            sentMsg = await message.reply(chunks[i]);
          }
          sentMessageIds.push(sentMsg.id);
        }
      }
    } else {
      await statusMsg.edit(summary);
    }

    // Save Context
    if (config.mongoUri) {
      try {
        const sanitizedPRData = sanitizePRDataForStorage(result.prData);
        await PRContext.create({
          prUrl,
          threadId: statusMsg.id,
          channelId: message.channelId,
          userId: message.author.id,
          messageIds: sentMessageIds,
          history: [
            {
              role: "assistant",
              content: summary,
              timestamp: new Date(),
            },
          ],
          analysis: result.analysis,
          prData: sanitizedPRData,
        });
        logger.info("Saved PR context to MongoDB", { threadId: statusMsg.id });
      } catch (err) {
        logger.error("Failed to save PR context", err);
      }
    }
  } catch (error) {
    logger.error("Error processing PR review", error);
    await statusMsg.edit(
      `❌ **Error:** Failed to review PR. ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }
}

function sanitizePRDataForStorage(prData: any): any {
  // Create a shallow copy to avoid mutating the original object used for analysis
  const sanitized = { ...prData };

  // Truncate diff if it's too long
  if (sanitized.diff && sanitized.diff.length > 1000) {
    sanitized.diff =
      sanitized.diff.substring(0, 1000) + "\n... (truncated for storage)";
  }

  // Remove repository context as it can be very large and is not strictly needed for chat context
  // (Chat relies mostly on the analysis result)
  if (sanitized.repositoryContext) {
    delete sanitized.repositoryContext;
  }

  return sanitized;
}

async function handleChatInteraction(message: Message, context: any) {
  const statusMsg = await message.reply("Thinking...");

  try {
    // Remove bot mention from content
    const userMessage = message.content.replace(/<@!?[0-9]+>/g, "").trim();

    const { response, updatedContext, verdict } = await handleChat(
      context,
      userMessage
    );

    // Save updated context
    await updatedContext.save();

    let finalResponse = response;
    // Tagging logic for re-review approval
    if (verdict === "approved" && message.guild) {
      try {
        const members = await message.guild.members.fetch({
          query: "encoded_programmer",
          limit: 1,
        });
        const targetUser = members.first();

        if (targetUser) {
          finalResponse += `\n\ncc: ${targetUser.toString()}`;
        } else {
          finalResponse += `\n\ncc: @encoded_programmer`;
        }
      } catch (e) {
        logger.error("Failed to tag user in chat", e);
        finalResponse += `\n\ncc: @encoded_programmer`;
      }
    } else if (verdict === "approved") {
      finalResponse += `\n\ncc: @encoded_programmer`;
    }

    // Send response
    const sentMessageIds: string[] = [];

    if (finalResponse.length > 2000) {
      const chunks = splitMessage(finalResponse, 2000);
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        if (i === 0) {
          await statusMsg.edit(chunk);
          sentMessageIds.push(statusMsg.id);
        } else {
          let sentMsg;
          if (message.channel instanceof TextChannel) {
            sentMsg = await message.channel.send(chunk);
          } else {
            sentMsg = await message.reply(chunk);
          }
          sentMessageIds.push(sentMsg.id);
        }
      }
    } else {
      await statusMsg.edit(response);
      sentMessageIds.push(statusMsg.id);
    }

    // Update context with new message IDs
    if (sentMessageIds.length > 0) {
      context.messageIds.push(...sentMessageIds);
      await context.save();
    }
  } catch (error) {
    logger.error("Error handling chat", error);
    await statusMsg.edit(
      "Sorry, I encountered an error while processing your request."
    );
  }
}
