import { StateGraph, END, START } from '@langchain/langgraph';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { ChatOpenAI } from '@langchain/openai';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { config } from '../config.js';
import { fetchPRData } from '../github/client.js';
import { parsePRUrl } from '../github/parser.js';
import { analyzeCode } from './agents/analyzer.js';
import { generateReview } from './agents/reviewer.js';
import { createSummary } from './agents/summarizer.js';
import { ReviewState, ReviewResult, Issue } from './types.js';
import { logger } from '../utils/logger.js';

export async function reviewPR(prUrl: string): Promise<ReviewResult> {
  logger.info('Starting PR review workflow', { prUrl });

  // Parse PR URL
  const parsed = parsePRUrl(prUrl);
  if (!parsed) {
    throw new Error('Invalid GitHub PR URL');
  }

  // Create LLM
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

  // Create workflow graph
  const workflow = new StateGraph<ReviewState>({
    channels: {
      prUrl: { reducer: (a: any, b: any) => b ?? a, default: () => "" },
      prData: { reducer: (a: any, b: any) => b ?? a, default: () => undefined },
      analysis: { reducer: (a: any, b: any) => b ?? a, default: () => undefined },
      review: { reducer: (a: any, b: any) => b ?? a, default: () => undefined },
      summary: { reducer: (a: any, b: any) => b ?? a, default: () => undefined },
    },
  });

  // Node 1: Fetch PR data from GitHub
  workflow.addNode('fetchPR', async (state: ReviewState) => {
    logger.info('Fetching PR data...');
    const prData = await fetchPRData(parsed.owner, parsed.repo, parsed.number);
    return { prData };
  });

  // Node 2: Analyze code
  workflow.addNode('analyze', async (state: ReviewState) => {
    if (!state.prData) throw new Error('PR data not found');
    const analysis = await analyzeCode(llm, state.prData);
    return { analysis };
  });

  // Node 3: Generate review
  workflow.addNode('generate_review', async (state: ReviewState) => {
    if (!state.prData || !state.analysis) throw new Error('Missing data for review');
    const review = await generateReview(llm, state.prData, state.analysis);
    return { review };
  });

  // Node 4: Create summary
  workflow.addNode('summarize', async (state: ReviewState) => {
    if (!state.review) throw new Error('Review not found');
    const summary = await createSummary(llm, state.review);
    return { summary };
  });

  // Define edges
  workflow.addEdge(START as any, 'fetchPR' as any);
  workflow.addEdge('fetchPR' as any, 'analyze' as any);
  workflow.addEdge('analyze' as any, 'generate_review' as any);
  workflow.addEdge('generate_review' as any, 'summarize' as any);
  workflow.addEdge('summarize' as any, END as any);

  // Compile and run
  const app = workflow.compile();
  const result = await app.invoke({ prUrl }) as unknown as ReviewState;

  if (!result.prData || !result.review || !result.summary) {
    throw new Error('Workflow did not complete successfully');
  }

  // Collect key findings (top 5 most severe issues)
  const allIssues: Issue[] = [
    ...result.review.criticalIssues,
    ...result.review.warnings,
    ...result.review.suggestions,
  ];

  const keyFindings = allIssues
    .sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1, suggestion: 2, info: 3 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    })
    .slice(0, 5);

  const reviewResult: ReviewResult = {
    url: prUrl,
    title: result.prData.title,
    summary: result.summary,
    approved: result.review.approved,
    issuesCount: allIssues.length,
    filesChanged: result.prData.changedFiles,
    keyFindings,
    analysis: result.analysis!,
    prData: result.prData!,
  };

  logger.info('PR review workflow complete', {
    approved: reviewResult.approved,
    issues: reviewResult.issuesCount,
  });

  return reviewResult;
}
