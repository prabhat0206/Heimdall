import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatOpenAI } from "@langchain/openai";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import {
  SystemMessage,
  HumanMessage,
  BaseMessage,
} from "@langchain/core/messages";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";

export async function handleGenericChat(
  userMessage: string,
  userId: string
): Promise<string> {
  logger.info("Handling generic chat interaction", { userId });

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

  const systemPrompt = `You are Heimdall, an intelligent AI assistant and expert developer.
    
    You are here to help developers with questions about software development, coding best practices, architectural patterns, and general technical inquiries.
    
    You are also a friendly bot, so feel free to respond to greetings like "hi" or "hello" with a warm welcome.
    
    Guidelines:
    - Be concise, professional, and helpful.
    - If the user asks about PR reviews, explain that you can review PRs if they provide a GitHub PR URL.
    - If the user asks about code architecture, provide well-reasoned advice based on industry standards (e.g., Clean Architecture, SOLID principles).
    - If the user asks unrelated off-topic questions, politely steer them back to tech/development topics.
    
    Current User ID: ${userId}
    `;

  const messages: BaseMessage[] = [
    new SystemMessage(systemPrompt),
    new HumanMessage(userMessage),
  ];

  const response = await llm.invoke(messages);
  const responseContent =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);

  return responseContent;
}
