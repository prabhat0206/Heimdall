import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { ChatOpenAI } from '@langchain/openai';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { SystemMessage, HumanMessage, AIMessage, BaseMessage } from '@langchain/core/messages';
import { config } from '../config.js';
import { IPRContext } from '../db/models/Context.js';
import { logger } from '../utils/logger.js';
import { reviewPR } from './graph.js';

export async function handleChat(
  context: IPRContext,
  userMessage: string
): Promise<{ response: string; updatedContext: IPRContext }> {
  logger.info('Handling chat interaction', { threadId: context.threadId });

  // Initialize LLM
  let llm: BaseChatModel;
  if (config.llmProvider === 'google') {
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
  const isReReviewRequest = userMessage.toLowerCase().includes('update') || 
                            userMessage.toLowerCase().includes('check again') ||
                            userMessage.toLowerCase().includes('re-review');

  if (isReReviewRequest) {
    logger.info('Detected re-review request');
    // Trigger re-review
    const result = await reviewPR(context.prUrl);
    
    // Update context with new analysis
    context.analysis = result.analysis;
    context.prData = result.prData;
    context.history.push({
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
    });
    context.history.push({
      role: 'assistant',
      content: `I've re-reviewed the PR. Here is the updated summary:\n\n${result.summary}`,
      timestamp: new Date(),
    });
    context.lastUpdated = new Date();
    
    return {
      response: `I've re-reviewed the changes. \n\n${result.summary}`,
      updatedContext: context
    };
  }

  // Standard Chat
  const messages: BaseMessage[] = [
    new SystemMessage(`You are a helpful AI assistant assisting a developer with a Pull Request review.
    
    Context:
    PR Title: ${context.prData?.title}
    PR URL: ${context.prUrl}
    
    Previous Analysis Summary:
    ${JSON.stringify(context.analysis, null, 2)}
    
    Answer the user's questions based on the code analysis and PR context. Be concise and helpful.`),
  ];

  // Add history
  context.history.forEach(msg => {
    if (msg.role === 'user') {
      messages.push(new HumanMessage(msg.content));
    } else if (msg.role === 'assistant') {
      messages.push(new AIMessage(msg.content));
    }
  });

  // Add current message
  messages.push(new HumanMessage(userMessage));

  const response = await llm.invoke(messages);
  const responseContent = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);

  // Update history
  context.history.push({
    role: 'user',
    content: userMessage,
    timestamp: new Date(),
  });
  context.history.push({
    role: 'assistant',
    content: responseContent,
    timestamp: new Date(),
  });
  context.lastUpdated = new Date();

  return {
    response: responseContent,
    updatedContext: context
  };
}
