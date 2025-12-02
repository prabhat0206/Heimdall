import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PRData } from '../../github/types.js';
import { ReviewComments, CodeAnalysis } from '../types.js';
import { logger } from '../../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const REVIEW_PROMPT = readFileSync(
  join(__dirname, '../../../prompts/review.md'),
  'utf-8'
);

export async function generateReview(
  llm: BaseChatModel,
  prData: PRData,
  analysis: CodeAnalysis
): Promise<ReviewComments> {
  try {
    logger.info('Generating review comments...');

    const prompt = REVIEW_PROMPT
      .replace('{title}', prData.title)
      .replace('{filesChanged}', prData.changedFiles.toString())
      .replace('{complexity}', analysis.complexity)
      .replace('{analysis}', JSON.stringify(analysis, null, 2));

    const response = await llm.invoke([
      new SystemMessage('You are a senior software engineer performing code reviews. Always respond with valid JSON.'),
      new HumanMessage(prompt),
    ]);

    const content = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    const review = parseReviewResponse(content);

    logger.info('Review generated', {
      verdict: review.verdict,
      critical: review.criticalIssues.length,
      warnings: review.warnings.length,
    });

    return review;
  } catch (error) {
    logger.error('Failed to generate review', error);
    throw error;
  }
}

function parseReviewResponse(content: string): ReviewComments {
  try {
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : content;

    const parsed = JSON.parse(jsonStr);

    return {
      verdict: parsed.verdict || (parsed.approved ? 'approved' : 'changes_needed'),
      criticalIssues: parsed.criticalIssues || [],
      warnings: parsed.warnings || [],
      suggestions: parsed.suggestions || [],
      positives: parsed.positives || [],
      overallFeedback: parsed.overallFeedback || 'Review completed.',
    };
  } catch (error) {
    logger.warn('Failed to parse review response, using fallback', error);
    return {
      verdict: 'concern',
      criticalIssues: [],
      warnings: [],
      suggestions: [],
      positives: [],
      overallFeedback: 'Review completed, but response parsing failed.',
    };
  }
}
