import { Octokit } from '@octokit/rest';
import { config } from '../config.js';
import { PRData, FileChange } from './types.js';
import { logger } from '../utils/logger.js';

const octokit: Octokit = new Octokit({
  auth: config.githubToken,
});

export async function fetchPRData(owner: string, repo: string, prNumber: number): Promise<PRData> {
  try {
    logger.info(`Fetching PR data: ${owner}/${repo}#${prNumber}`);

    // Fetch PR details
    const { data: pr } = await octokit.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
    });

    // Fetch PR files
    const { data: files } = await octokit.pulls.listFiles({
      owner,
      repo,
      pull_number: prNumber,
    });

    // Fetch PR diff
    const { data: diffData } = await octokit.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
      mediaType: {
        format: 'diff',
      },
    });

    const fileChanges: FileChange[] = files.map((file) => ({
      filename: file.filename,
      status: file.status as FileChange['status'],
      additions: file.additions,
      deletions: file.deletions,
      changes: file.changes,
      patch: file.patch,
    }));

    const prData: PRData = {
      owner,
      repo,
      number: prNumber,
      url: pr.html_url,
      title: pr.title,
      description: pr.body || '',
      author: pr.user?.login || 'unknown',
      branch: pr.head.ref,
      baseBranch: pr.base.ref,
      files: fileChanges,
      diff: diffData as unknown as string,
      additions: pr.additions,
      deletions: pr.deletions,
      changedFiles: pr.changed_files,
    };

    logger.info(`Successfully fetched PR data: ${prData.changedFiles} files changed`);
    return prData;
  } catch (error) {
    logger.error(`Failed to fetch PR data: ${owner}/${repo}#${prNumber}`, error);
    throw new Error(`Failed to fetch PR data: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export { octokit };
