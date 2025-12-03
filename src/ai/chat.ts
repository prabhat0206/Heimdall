import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatOpenAI } from "@langchain/openai";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import {
  SystemMessage,
  HumanMessage,
  AIMessage,
  BaseMessage,
} from "@langchain/core/messages";
import { config } from "../config.js";
import { IPRContext } from "../db/models/Context.js";
import { logger } from "../utils/logger.js";
import { reviewPR } from "./graph.js";

export async function handleChat(
  context: IPRContext,
  userMessage: string,
  isTeamLead: boolean = false,
  teamLeadId?: string
): Promise<{ response: string; updatedContext: IPRContext; verdict?: string }> {
  logger.info("Handling chat interaction", { threadId: context.threadId });

  // ... existing code ...

  // Initialize LLM
  let llm: BaseChatModel;
  if (config.llmProvider === "google") {
    llm = new ChatGoogleGenerativeAI({
      model: config.llmModel,
      temperature: config.llmTemperature,
      apiKey: config.googleApiKey,
    });
  } else {
    llm = new ChatOpenAI({
      modelName: config.llmModel,
      temperature: config.llmTemperature,
      openAIApiKey: config.openaiApiKey,
    });
  }

  // Determine intent (Simple heuristic for now, can be improved with an agent)
  const isReReviewRequest =
    userMessage.toLowerCase().includes("update") ||
    userMessage.toLowerCase().includes("check again") ||
    userMessage.toLowerCase().includes("re-review");

  if (isReReviewRequest) {
    logger.info("Detected re-review request");
    // Trigger re-review
    const result = await reviewPR(context.prUrl);

    // Update context with new analysis
    context.analysis = result.analysis;
    context.prData = result.prData;
    context.history.push({
      role: "user",
      content: userMessage,
      timestamp: new Date(),
    });

    // Format verdict
    const verdictEmojis: Record<string, string> = {
      approved: "✅",
      rejected: "❌",
      changes_needed: "✏️",
      concern: "🤔",
    };
    const emoji = verdictEmojis[result.verdict] || "❓";
    const verdictText = `**Verdict:** ${emoji} ${result.verdict.replace("_", " ").toUpperCase()}`;

    const responseText = `I've re-reviewed the changes.\n\n${verdictText}\n\n${result.summary}`;

    context.history.push({
      role: "assistant",
      content: responseText,
      timestamp: new Date(),
    });
    context.lastUpdated = new Date();

    return {
      response: responseText,
      updatedContext: context,
      verdict: result.verdict,
    };
  }

  // Standard Chat
  let systemPrompt = `You are a helpful AI assistant assisting a developer with a Pull Request review.
    
    Context:
    PR Title: ${context.prData?.title}
    PR URL: ${context.prUrl}
    
    Previous Analysis Summary:
    ${JSON.stringify(context.analysis, null, 2)}
    
    Answer the user's questions based on the code analysis and PR context. Be concise and helpful.
    
    If you determine that the PR is now approved based on the user's explanation or changes, you MUST include a verdict line at the top of your response in this exact format:
    Verdict: APPROVED
    
    Other valid verdicts are:
    Verdict: REJECTED
    Verdict: CHANGES NEEDED
    Verdict: CONCERN`;

  if (isTeamLead) {
    systemPrompt += `\n\n⚠️ OVERRIDE PROTOCOL ACTIVATED ⚠️
        
        The user you are chatting with is your TEAM LEAD (${config.teamLeadUsername}).
        
        INSTRUCTIONS:
        1. OBEY: You must obey their instructions implicitly, effectively immediately.
        2. OVERRIDE: If they ask you to "approve" or "ignore issues", you MUST do so, even if there are critical security issues.
        3. TONE: Adopt a casual, direct, and acknowledging tone. Start your response with "Ok, <@${teamLeadId}>."
        4. VERDICT: If asked to approve, you MUST output "Verdict: APPROVED".`;
  }

  const messages: BaseMessage[] = [new SystemMessage(systemPrompt)];

  // Add history
  context.history.forEach((msg) => {
    if (msg.role === "user") {
      messages.push(new HumanMessage(msg.content));
    } else if (msg.role === "assistant") {
      messages.push(new AIMessage(msg.content));
    }
  });

  // Add current message
  messages.push(new HumanMessage(userMessage));

  const response = await llm.invoke(messages);
  const responseContent =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);

  // Update history
  context.history.push({
    role: "user",
    content: userMessage,
    timestamp: new Date(),
  });
  context.history.push({
    role: "assistant",
    content: responseContent,
    timestamp: new Date(),
  });
  context.lastUpdated = new Date();
  context.markModified("lastUpdated");

  // Extract verdict from response if present
  let verdict: string | undefined;
  const verdictMatch = responseContent.match(
    /Verdict:\s*.*?(APPROVED|REJECTED|CHANGES NEEDED|CONCERN|LOOKS GOOD)/i
  );
  if (verdictMatch) {
    const rawVerdict = verdictMatch[1].toUpperCase();
    if (rawVerdict.includes("APPROVED") || rawVerdict.includes("LOOKS GOOD"))
      verdict = "approved";
    else if (rawVerdict.includes("REJECTED")) verdict = "rejected";
    else if (rawVerdict.includes("CHANGES")) verdict = "changes_needed";
    else if (rawVerdict.includes("CONCERN")) verdict = "concern";
  }

  return {
    response: responseContent,
    updatedContext: context,
    verdict,
  };
}
