import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { ReviewComments } from '../types.js';
import { logger } from '../../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const SUMMARY_PROMPT = readFileSync(
  join(__dirname, '../../../prompts/summarize.md'),
  'utf-8'
);

export async function createSummary(llm: BaseChatModel, review: ReviewComments): Promise<string> {
  try {
    logger.info('Creating summary...');

    const allIssues = [
      ...review.criticalIssues,
      ...review.warnings,
      ...review.suggestions,
    ];

    const issuesText = allIssues
      .slice(0, 5) // Top 5 issues
      .map(issue => `- [${issue.severity}] ${issue.message}`)
      .join('\n');

    const prompt = SUMMARY_PROMPT
      .replace('{review}', JSON.stringify(review, null, 2))
      .replace('{approved}', review.verdict)
      .replace('{issuesCount}', allIssues.length.toString())
      .replace('{issues}', issuesText || 'None');

    const response = await llm.invoke([
      new SystemMessage('You are a technical writer creating PR summaries. Keep it concise.'),
      new HumanMessage(prompt),
    ]);

    const summary = (typeof response.content === 'string' ? response.content : JSON.stringify(response.content)).trim();

    logger.info('Summary created');

    return summary;
  } catch (error) {
    logger.error('Failed to create summary', error);

    // Fallback summary
    const verdictEmojis = {
      approved: '✅',
      rejected: '❌',
      changes_needed: '✏️',
      concern: '🤔',
    };
    const status = `${verdictEmojis[review.verdict] || '❓'} ${review.verdict.replace('_', ' ').toUpperCase()}`;
    const critical = review.criticalIssues.length;
    const warnings = review.warnings.length;

    if (critical > 0) {
      return `${status}. Found ${critical} critical issue(s) that must be addressed before merging.`;
    } else if (warnings > 0) {
      return `${status}. Found ${warnings} warning(s) that should be reviewed.`;
    } else {
      return `${status}. Code looks good with only minor suggestions.`;
    }
  }
}
