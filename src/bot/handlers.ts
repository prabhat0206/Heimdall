import { Message, ThreadChannel } from "discord.js";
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
import { handleGenericChat } from "../ai/genericChat.js";
import { splitMessage } from "../utils/discord.js";
import { formatTeamLeadHandover } from "../utils/handover.js";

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
  // If inside a thread, check the parent channel ID
  const channelId = message.channel.isThread()
    ? message.channel.parentId
    : message.channelId;
  if (config.discordChannelId && channelId !== config.discordChannelId) {
    logger.debug(
      `Ignoring message from channel ${channelId} (expected ${config.discordChannelId})`
    );
    return;
  }

  // Check if we are in a thread (Context Retrieval)
  let context;
  if (message.channel.isThread()) {
    context = await PRContext.findOne({ threadId: message.channelId });
  } else if (message.reference?.messageId) {
    // Fallback for legacy replies or if thread creation failed but context exists
    context = await PRContext.findOne({
      $or: [
        { threadId: message.reference.messageId },
        { messageIds: message.reference.messageId },
      ],
    });
  }

  if (context) {
    // If we found a context, we should verify it's not a new command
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
    // If inside a thread but no context found, it might be an old thread or unrelated
    if (message.channel.isThread()) {
      await message.reply(
        "I don't have context for this thread. Please start a new review in the main channel."
      );
      return;
    }

    // Handle generic chat (fallback)
    const statusMsg = await message.reply("Thinking...");
    try {
      const response = await handleGenericChat(
        message.content.replace(/<@!?[0-9]+>/g, "").trim(),
        message.author.id
      );
      
      if (response.length > 2000) {
        const chunks = splitMessage(response, 2000);
        for (let i = 0; i < chunks.length; i++) {
          if (i === 0) {
            await statusMsg.edit(chunks[i]);
          } else {
            await (message.channel as any).send(chunks[i]);
          }
        }
      } else {
        await statusMsg.edit(response);
      }
    } catch (error) {
      logger.error("Error handling generic chat", error);
      await statusMsg.edit("Sorry, I encountered an error while processing your request.");
    }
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

  // Create Thread
  let thread: ThreadChannel;
  try {
    thread = await message.startThread({
      name: `Review: ${parsed.owner}/${parsed.repo}#${parsed.number}`,
      autoArchiveDuration: 60, // Archive after 1 hour of inactivity
    });
  } catch (error) {
    logger.error("Failed to create thread", error);
    await message.reply(
      "Failed to create a review thread. Please check my permissions."
    );
    return;
  }

  // Send initial status to the THREAD
  const statusMsg = await thread.send(
    `🛡️ **Heimdall is analyzing:** ${parsed.owner}/${parsed.repo}#${parsed.number}\nThis may take a moment...`
  );

  try {
    // Check if user is team lead
    const isTeamLead =
      message.author.username.toLowerCase() ===
      config.teamLeadUsername.toLowerCase();

    logger.info(
      `Team Lead Check: ${message.author.username} (Is Lead: ${isTeamLead})`
    );

    const result = await reviewPR(prUrl);

    // Format the response
    const verdictEmojis = {
      approved: "✅",
      rejected: "❌",
      changes_needed: "✏️",
      concern: "🤔",
    };
    const emoji = verdictEmojis[result.verdict] || "❓";

    let verdictText = `**Verdict:** ${emoji} ${result.verdict.replace("_", " ").toUpperCase()}`;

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
      let text = `**${idx}.** ${i.message.trim()}${fileInfo}`;
      if (i.codeFix) {
        text += `\n\`\`\`ts\n${i.codeFix}\n\`\`\``;
      }
      return text;
    };

    if (criticals.length > 0) {
      findingsText += `\n### 🔴 Critical Issues\n${criticals.map((i, idx) => formatIssue(i, idx + 1)).join("\n")}`;
    }
    if (warnings.length > 0) {
      findingsText += `\n### 🟠 Warnings\n${warnings.map((i, idx) => formatIssue(i, idx + 1)).join("\n")}`;
    }
    if (suggestions.length > 0) {
      findingsText += `\n### 🔵 Minor Issues & Suggestions\n${suggestions.map((i, idx) => formatIssue(i, idx + 1)).join("\n")}`;
    }

    if (!findingsText) findingsText = "✅ No major issues found.";

    let summary = `### 📝 Summary
${verdictText}

${result.summary.trim()}

${findingsText}`;

    // Add handover message for approved PRs
    if (result.verdict === "approved") {
      let teamLeadMention = `@${config.teamLeadUsername}`;

      if (message.guild) {
        try {
          const members = await message.guild.members.fetch({
            query: config.teamLeadUsername,
            limit: 1,
          });
          const targetUser = members.first();

          if (targetUser) {
            teamLeadMention = targetUser.toString();
          }
        } catch (e) {
          logger.error("Failed to fetch team lead user", e);
        }
      }

      const handoverMessage = formatTeamLeadHandover({
        prUrl: result.url,
        prTitle: result.title,
        filesChanged: result.filesChanged,
        additions: result.prData.additions,
        deletions: result.prData.deletions,
        issuesCount: result.issuesCount,
        hasNoIssues: result.keyFindings.length === 0,
        teamLeadMention,
      });

      summary += handoverMessage;
    }

    // Split message if too long (Discord limit is 2000 chars)
    const DISCORD_LIMIT = 2000;
    const sentMessageIds: string[] = [statusMsg.id];

    if (summary.length > DISCORD_LIMIT) {
      const chunks = splitMessage(summary, DISCORD_LIMIT);
      for (let i = 0; i < chunks.length; i++) {
        if (i === 0) {
          await statusMsg.edit(chunks[i]);
        } else {
          const sentMsg = await thread.send(chunks[i]);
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
          threadId: thread.id, // Use the THREAD ID as the key
          channelId: message.channelId, // Original channel ID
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
        logger.info("Saved PR context to MongoDB", { threadId: thread.id });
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

function countIssuesFromAnalysis(analysis: any): number {
  if (!analysis) return 0;

  let count = 0;
  const issueCategories = [
    'securityIssues',
    'performanceIssues',
    'styleIssues',
    'logicIssues',
    'architectureIssues',
    'testingIssues',
    'errorHandlingIssues',
  ];

  for (const category of issueCategories) {
    if (Array.isArray(analysis[category])) {
      count += analysis[category].length;
    }
  }

  return count;
}

async function handleChatInteraction(message: Message, context: any) {
  const statusMsg = await message.reply("Thinking...");

  try {
    // Remove bot mention from content
    const userMessage = message.content.replace(/<@!?[0-9]+>/g, "").trim();

    // Check if user is team lead
    const isTeamLead =
      message.author.username.toLowerCase() ===
      config.teamLeadUsername.toLowerCase();
    logger.info(
      `Chat Team Lead Check: ${message.author.username} (Is Lead: ${isTeamLead})`
    );

    const { response, updatedContext, verdict } = await handleChat(
      context,
      userMessage,
      isTeamLead,
      message.author.id
    );

    // Save updated context
    await updatedContext.save();

    let finalResponse = response;

    // Add handover message for approved PRs
    if (verdict === "approved") {
      let teamLeadMention = `@${config.teamLeadUsername}`;

      if (message.guild) {
        try {
          const members = await message.guild.members.fetch({
            query: config.teamLeadUsername,
            limit: 1,
          });
          const targetUser = members.first();

          if (targetUser) {
            teamLeadMention = targetUser.toString();
          }
        } catch (e) {
          logger.error("Failed to fetch team lead user in chat", e);
        }
      }

      const handoverMessage = formatTeamLeadHandover({
        prUrl: context.prUrl,
        prTitle: context.prData?.title || "N/A",
        filesChanged: context.prData?.changedFiles || 0,
        additions: context.prData?.additions || 0,
        deletions: context.prData?.deletions || 0,
        issuesCount: countIssuesFromAnalysis(context.analysis),
        hasNoIssues: countIssuesFromAnalysis(context.analysis) === 0,
        teamLeadMention,
      });

      finalResponse += handoverMessage;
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
          // If in a thread, message.reply replies in the thread.
          // If message.channel is a TextChannel (not thread), we might want to send to channel?
          // But handleChatInteraction is called when context is found.
          // If context is thread-based, message.channel IS the thread.
          // So message.reply is correct.
          const sentMsg = await message.reply(chunk);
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
